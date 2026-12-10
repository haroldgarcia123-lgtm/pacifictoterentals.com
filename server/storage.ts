import { orders, type Order, type InsertOrder } from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

export interface IStorage {
  createOrder(order: InsertOrder): Order;
  getOrder(id: number): Order | undefined;
  getOrders(): Order[];
  updateOrderStatus(id: number, status: string): Order | undefined;
  deleteOrder(id: number): boolean;
}

export class DatabaseStorage implements IStorage {
  createOrder(order: InsertOrder): Order {
    return db.insert(orders).values({
      ...order,
      createdAt: new Date().toISOString(),
    }).returning().get();
  }

  getOrder(id: number): Order | undefined {
    return db.select().from(orders).where(eq(orders.id, id)).get();
  }

  getOrders(): Order[] {
    return db.select().from(orders).all();
  }

  updateOrderStatus(id: number, status: string): Order | undefined {
    const existing = this.getOrder(id);
    if (!existing) return undefined;
    db.update(orders).set({ status }).where(eq(orders.id, id)).run();
    return this.getOrder(id);
  }

  deleteOrder(id: number): boolean {
    const result = db.delete(orders).where(eq(orders.id, id)).run();
    return result.changes > 0;
  }
}

export const storage = new DatabaseStorage();
