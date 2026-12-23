import type { Metadata } from "next";

import type { BookableProps } from "../../../_lib/bookable";
import BookableForm from "../../../_components/bookable-form";

export const metadata: Metadata = { title: "Book a band — Wedtopia" };
export default function BookBandPage(props: BookableProps) {
  return <BookableForm kind="performer" {...props} />;
}
