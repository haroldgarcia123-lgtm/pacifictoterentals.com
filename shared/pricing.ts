// Single source of truth for the approved menu.
// Every rental is two weeks. Used by the pricing UI and by the server to compute order totals.

export interface RentalPackage {
  name: string;
  totes: number;
  /** Two-week package price. */
  price: number;
  description: string;
  popular?: boolean;
}

export const BASE_RENTAL_WEEKS = 2;

export const PACKAGES: RentalPackage[] = [
  {
    name: "Small",
    totes: 15,
    price: 149,
    description: "10 standard + 5 heavy-duty totes, dolly, 2-week rental",
  },
  {
    name: "Medium",
    totes: 30,
    price: 229,
    description: "20 standard + 10 heavy-duty totes, dolly, 2-week rental",
    popular: true,
  },
  {
    name: "Large",
    totes: 45,
    price: 299,
    description: "30 standard + 15 heavy-duty totes, dolly, 2-week rental",
  },
  {
    name: "XL",
    totes: 60,
    price: 399,
    description: "40 standard + 20 heavy-duty totes, dolly, 2-week rental. $8 per tote over 60",
  },
];

/** Extra totes beyond the package, for Small/Medium/Large. */
export const EXTRA_TOTE_PRICE = 6;
/** XL: price per tote over the 60 included. */
export const XL_OVER_60_TOTE_PRICE = 8;
export const LOST_TOTE_FEE = 25;

/** Existing add-on not covered by the package menu; price unchanged. */
export const VACUUM_SEAL_BAGS_PRICE = 39;

export function findPackage(name: string): RentalPackage | undefined {
  return PACKAGES.find((p) => p.name === name);
}

export function extraTotePrice(packageName: string): number {
  return packageName === "XL" ? XL_OVER_60_TOTE_PRICE : EXTRA_TOTE_PRICE;
}

export interface OrderPricingInput {
  packageName: string;
  /** Accepted on existing orders and ignored. Rentals are always two weeks. */
  rentalWeeks?: number | null;
  extraTotes?: number | null;
  vacuumSealBags?: number | null;
}

/**
 * Computes the order total from the two-week menu.
 * Returns null if the package name isn't part of the menu (caller decides what to do).
 * A client-supplied rental length does not change the total.
 */
export function calculateOrderTotal(input: OrderPricingInput): number | null {
  const pkg = findPackage(input.packageName);
  if (!pkg) return null;
  let total = pkg.price;
  total += (input.extraTotes ?? 0) * extraTotePrice(pkg.name);
  if (input.vacuumSealBags) total += VACUUM_SEAL_BAGS_PRICE;
  return total;
}
