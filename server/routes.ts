import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { insertOrderSchema } from "@shared/schema";
import { BASE_RENTAL_WEEKS, calculateOrderTotal, findPackage } from "@shared/pricing";
import { requireAdmin } from "./adminAuth";
import { sendOrderNotification } from "./orderAlert";

const ORDER_STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number];

function parseOrderId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === "") return null;
  const id = parseInt(raw, 10);
  if (Number.isNaN(id)) return null;
  return id;
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export async function registerRoutes(server: Server, app: Express) {
  // Create a new order. The booking page reads this response for confirmation.
  // It does not call the admin read endpoints below.
  app.post("/api/orders", (req, res) => {
    try {
      const parsed = insertOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid order data", details: parsed.error.issues });
      }
      // Compute the total from the two-week menu rather than trusting the client's total.
      // rentalWeeks is still accepted so existing order payloads keep working, and ignored.
      const data = { ...parsed.data };
      const menuTotal = calculateOrderTotal(data);
      const menuPackage = findPackage(data.packageName);
      if (menuTotal !== null && menuPackage) {
        if (data.totalPrice !== menuTotal) {
          console.warn(
            `Order total from client ($${data.totalPrice}) differs from menu total ($${menuTotal}) for ${data.packageName}; using menu total.`,
          );
        }
        data.totalPrice = menuTotal;
        data.packagePrice = menuPackage.price;
        data.rentalWeeks = BASE_RENTAL_WEEKS;
      } else {
        return res.status(400).json({
          error: `Unknown package "${data.packageName}". Please choose a package from the current menu.`,
        });
      }
      const order = storage.createOrder(data);
      // Email is best-effort and must not fail or delay the order response.
      void sendOrderNotification(order);
      return res.status(201).json(order);
    } catch (error) {
      console.error("Error creating order:", error);
      return res.status(500).json({ error: "Failed to create order" });
    }
  });

  // Full order records, including customer contact details. Admin key required.
  app.get("/api/orders", requireAdmin, (_req, res) => {
    try {
      const allOrders = storage.getOrders();
      return res.json(allOrders);
    } catch (error) {
      return res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  app.get("/api/orders/:id", requireAdmin, (req, res) => {
    try {
      const id = parseOrderId(req.params.id);
      if (id === null) {
        return res.status(400).json({ error: "Invalid order ID" });
      }
      const order = storage.getOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      return res.json(order);
    } catch (error) {
      return res.status(500).json({ error: "Failed to fetch order" });
    }
  });

  app.patch("/api/orders/:id/status", requireAdmin, (req, res) => {
    try {
      const id = parseOrderId(req.params.id);
      if (id === null) {
        return res.status(400).json({ error: "Invalid order ID" });
      }
      const status =
        req.body && typeof req.body === "object" ? (req.body as { status?: unknown }).status : undefined;
      if (!isOrderStatus(status)) {
        return res.status(400).json({
          error: "Invalid status. Use pending, confirmed, cancelled, or completed.",
        });
      }
      const order = storage.updateOrderStatus(id, status);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      return res.json(order);
    } catch (error) {
      console.error("Error updating order status:", error);
      return res.status(500).json({ error: "Failed to update order" });
    }
  });

  app.delete("/api/orders/:id", requireAdmin, (req, res) => {
    try {
      const id = parseOrderId(req.params.id);
      if (id === null) {
        return res.status(400).json({ error: "Invalid order ID" });
      }
      const deleted = storage.deleteOrder(id);
      if (!deleted) {
        return res.status(404).json({ error: "Order not found" });
      }
      return res.json({ deleted: true, id });
    } catch (error) {
      console.error("Error deleting order:", error);
      return res.status(500).json({ error: "Failed to delete order" });
    }
  });
}
