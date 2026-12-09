import {
  PACKAGES,
  EXTRA_TOTE_PRICE,
  XL_OVER_60_TOTE_PRICE,
  LOST_TOTE_FEE,
  REALTOR_DECLUTTER,
} from "@shared/pricing";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const list = (pick: (pkg: (typeof PACKAGES)[number]) => number) =>
  PACKAGES.map((pkg) => `${pkg.name} $${pick(pkg)}`).join(", ");

const faqs = [
  {
    question: "What types of totes do you provide?",
    answer:
      "Every package includes two types: Standard totes (collapsible, 16.5 gallon, 50 lb capacity) for clothes, linens, kitchen items, and decor. Plus Heavy-Duty totes (27 gallon, 75 lb capacity) for books, tools, and heavier items. Both are stackable with attached lids.",
  },
  {
    question: "How many totes do I need?",
    answer:
      "It depends on your home size. Small: 15 totes (10 standard + 5 heavy-duty). Medium: 30 totes (20 standard + 10 heavy-duty). Large: 45 totes (30 standard + 15 heavy-duty). XL: 60 totes (40 standard + 20 heavy-duty). If you're unsure, we recommend going one size up.",
  },
  {
    question: "Do I need to clean the totes?",
    answer:
      "No — we sanitize every single tote between rentals. Just pack, move, and leave the rest to us.",
  },
  {
    question: "How much does a rental cost?",
    answer:
      `Two-week rentals: ${list((p) => p.price)}. One-week rentals: ${list((p) => p.oneWeekPrice)}. Extra totes are $${EXTRA_TOTE_PRICE} each (XL: $${XL_OVER_60_TOTE_PRICE} per tote over 60). Every package includes a dolly plus delivery and pickup.`,
  },
  {
    question: "What if I need more time?",
    answer:
      `You can add extra weeks to your rental — ${list((p) => p.extraWeekPrice)} per extra week. Select the extended rental add-on when booking, or contact us during your rental period.`,
  },
  {
    question: "What if a tote is lost or not returned?",
    answer:
      `Lost or unreturned totes are $${LOST_TOTE_FEE} each.`,
  },
  {
    question: "Do you have a package for realtors?",
    answer:
      `${REALTOR_DECLUTTER.name}: ${REALTOR_DECLUTTER.totes} totes for ${REALTOR_DECLUTTER.weeks} weeks, $${REALTOR_DECLUTTER.price}.`,
  },
  {
    question: "What areas do you deliver to?",
    answer:
      "We deliver to all of Oahu — Honolulu, Kapolei, Ewa Beach, Mililani, Kaneohe, Kailua, North Shore, Pearl City, Aiea, Waikiki, and everywhere in between.",
  },
  {
    question: "How do I return them?",
    answer:
      "Just stack them up at your door. We'll come pick them up on your scheduled pickup date — no need to be home. It's that simple.",
  },
];

export default function FAQSection() {
  return (
    <section id="faq" className="py-20 sm:py-28 bg-card">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-16">
          <span className="text-sm font-semibold uppercase tracking-widest text-[#DAA520] mb-3 block">
            Questions?
          </span>
          <h2 className="font-display text-3xl sm:text-4xl tracking-tight" data-testid="faq-title">
            Frequently Asked Questions
          </h2>
        </div>

        <Accordion type="single" collapsible className="space-y-3">
          {faqs.map((faq, i) => (
            <AccordionItem
              key={i}
              value={`item-${i}`}
              className="border border-border rounded-xl px-6 data-[state=open]:border-[#C62828]/30 transition-colors"
              data-testid={`faq-item-${i}`}
            >
              <AccordionTrigger className="text-left font-semibold text-sm sm:text-base hover:no-underline py-5">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground text-sm leading-relaxed pb-5">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
