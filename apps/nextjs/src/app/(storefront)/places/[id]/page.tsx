import type { BookableProps } from "../../_lib/bookable";
import BookableDetails from "../../_components/bookable-details";
import { bookableMetadata } from "../../_lib/bookable";

export const generateMetadata = (props: BookableProps) =>
  bookableMetadata(props, "place");
export default function PlacePage(props: BookableProps) {
  return <BookableDetails kind="place" {...props} />;
}
