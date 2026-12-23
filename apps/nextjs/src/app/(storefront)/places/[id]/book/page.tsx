import type { Metadata } from "next";

import type { BookableProps } from "../../../_lib/bookable";
import BookableForm from "../../../_components/bookable-form";

export const metadata: Metadata = { title: "Book a place — Wedtopia" };
export default function BookPlacePage(props: BookableProps) {
  return <BookableForm kind="place" {...props} />;
}
