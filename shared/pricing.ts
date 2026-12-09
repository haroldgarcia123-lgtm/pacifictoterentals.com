// Single source of truth for the approved menu (Harold, Dec 9, 2026).
// Used by the pricing/add-on/booking UI and by the server to compute order totals.

export interface RentalPackage {
  name: string;
  totes: number;
  /** Two-week package price (the base rental period). */
  price: number;
  oneWeekPrice: number;
  extraWeekPrice: number;
  description: string;
  popular?: boolean;
}

export const BASE_RENTAL_WEEKS = 2;

export const PACKAGES: RentalPackage[] = [
  {
    name: "Small",
    totes: 15,
    price: 149,
    oneWeekPrice: 109,
    extraWeekPrice: 39,
    description: "10 standard + 5 heavy-duty totes, dolly, 2-week rental",
  },
  {
    name: "Medium",
    totes: 30,
    price: 229,
    oneWeekPrice: 159,
    extraWeekPrice: 59,
    description: "20 standard + 10 heavy-duty totes, dolly, 2-week rental",
    popular: true,
  },
  {
    name: "Large",
    totes: 45,
    price: 299,
    oneWeekPrice: 209,
    extraWeekPrice: 75,
    description: "30 standard + 15 heavy-duty totes, dolly, 2-week rental",
  },
  {
    name: "XL",
    totes: 60,
    price: 399,
    oneWeekPrice: 279,
    extraWeekPrice: 100,
    description: "40 standard + 20 heavy-duty totes, dolly, 2-week rental. $8 per tote over 60",
  },
];

/** Extra totes beyond the package, for Small/Medium/Large. */
export const EXTRA_TOTE_PRICE = 6;
/** XL: price per tote over the 60 included. */
export const XL_OVER_60_TOTE_PRICE = 8;
export const LOST_TOTE_FEE = 25;

export const REALTOR_DECLUTTER = {
  name: "Realtor Listing Declutter",
  totes: 25,
  weeks: 4,
  price: 199,
};

/** Existing add-on not covered by the new menu; price unchanged. */
export const VACUUM_SEAL_BAGS_PRICE = 39;

/** The "Extended Rental" add-on takes the 2-week rental to 4 weeks. */
export const EXTENDED_RENTAL_EXTRA_WEEKS = 2;

export function findPackage(name: string): RentalPackage | undefined {
  return PACKAGES.find((p) => p.name === name);
}

/** Cost of adding the "Extended Rental (4 weeks)" add-on: 2 extra weeks. */
export function extendedRentalSurcharge(packageName: string): number {
  const pkg = findPackage(packageName);
  return pkg ? pkg.extraWeekPrice * EXTENDED_RENTAL_EXTRA_WEEKS : 0;
}

export function extraTotePrice(packageName: string): number {
  return packageName === "XL" ? XL_OVER_60_TOTE_PRICE : EXTRA_TOTE_PRICE;
}

export interface OrderPricingInput {
  packageName: string;
  rentalWeeks?: number | null;
  extraTotes?: number | null;
  vacuumSealBags?: number | null;
}

/**
 * Computes the order total from the approved menu.
 * Returns null if the package name isn't part of the menu (caller decides what to do).
 * - 1 week: one-week price
 * - 2 weeks: package price
 * - 3+ weeks: package price + extra-week price per week beyond 2
 */
export function calculateOrderTotal(input: OrderPricingInput): number | null {
  const pkg = findPackage(input.packageName);
  if (!pkg) return null;
  const weeks = input.rentalWeeks ?? BASE_RENTAL_WEEKS;
  let total: number;
  if (weeks === 1) {
    total = pkg.oneWeekPrice;
  } else {
    total = pkg.price + Math.max(0, weeks - BASE_RENTAL_WEEKS) * pkg.extraWeekPrice;
  }
  total += (input.extraTotes ?? 0) * extraTotePrice(pkg.name);
  if (input.vacuumSealBags) total += VACUUM_SEAL_BAGS_PRICE;
  return total;
}
