import type { BusinessKind } from "@acme/api/weddings/marketplace";

/** How each kind of business is spoken to when it registers and in its dashboard. */
export const businessWords = {
  place: {
    type: "Wedding place",
    summary: "Halls, gardens, hotels, boats and other places to celebrate.",
    register: "/places/register",
    title: "Register your place",
    question: "Have a place to rent out?",
    intro:
      "For halls, gardens, hotels, boats and anywhere else couples can marry.",
    details: "Your business",
    name: "Business name",
    about: "Where you are and what makes your places special",
    item: "place",
    items: "places",
    example: "Rooms, equipment, opening hours, parking, plan for rain",
  },
  performer: {
    type: "Band or performer",
    summary: "Bands, DJs, solo musicians and dancers.",
    register: "/bands/register",
    title: "Register your band or act",
    question: "Do you perform at weddings?",
    intro: "For bands, DJs, solo musicians and dancers who play at weddings.",
    details: "Your band or act",
    name: "Band or stage name",
    about: "Who you are, what you play and where you have performed",
    item: "act",
    items: "acts",
    example: "Style, length, number of performers, sound and lights included",
  },
  shop: {
    type: "Shop or service",
    summary: "Flowers, food, cakes, dresses, suits, cars and equipment.",
    register: "/shops/register",
    title: "Register your shop",
    question: "Do you sell or rent wedding goods?",
    intro:
      "For florists, caterers, pastry chefs, and dress, car or equipment rental.",
    details: "Your shop",
    name: "Shop name",
    about: "What you make or rent out, and what makes it special",
    item: "product",
    items: "products",
    example: "What is included, sizes, materials, set-up",
  },
} satisfies Record<BusinessKind, Record<string, string>>;
export const capital = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
