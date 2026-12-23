import type { BookableProps } from "../../_lib/bookable";
import BookableDetails from "../../_components/bookable-details";
import { bookableMetadata } from "../../_lib/bookable";

export const generateMetadata = (props: BookableProps) =>
  bookableMetadata(props, "performer");
export default function BandPage(props: BookableProps) {
  return <BookableDetails kind="performer" {...props} />;
}
