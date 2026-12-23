import { cn } from "@acme/ui";

/** Tailwind classes for the looks that recur across pages. One-off styles stay in the markup. */

export const site =
  "min-h-screen bg-paper font-plain text-[14px]/[1.5] text-ink scheme-light";
export const page = `${site} flex flex-col`;
export const main =
  "mx-auto w-full max-w-[1200px] flex-1 px-[30px] pt-[35px] pb-[70px] max-[550px]:px-5 max-[550px]:py-[25px]";
export const header =
  "relative flex h-24 w-full items-center justify-between gap-[25px] bg-cream px-[calc(5%+max(0px,50%-720px))] shadow-card max-[760px]:h-[77px] max-[760px]:gap-3 max-[550px]:h-auto max-[550px]:flex-col max-[550px]:gap-1.5 max-[550px]:px-5 max-[550px]:py-[18px]";
export const logo =
  "flex items-center gap-[11px] font-display text-[34px] font-bold tracking-[-1.5px] max-[760px]:text-[29px]";
export const nav =
  "flex items-center gap-7 max-[760px]:ml-auto max-[550px]:mx-0 max-[550px]:flex-wrap max-[550px]:justify-center max-[550px]:gap-x-[18px] max-[550px]:gap-y-0";
export const navLink =
  "inline-block py-2.5 aria-[current=page]:border-b aria-[current=page]:border-ink";
export const count = "ml-1 rounded-[20px] bg-mist px-1.5 py-0.5 text-[10px]";
export const footer =
  "m-auto flex max-w-[1280px] items-center gap-[30px] px-[5%] pt-[37px] pb-[70px] max-[760px]:flex-wrap max-[760px]:gap-x-[18px] max-[760px]:gap-y-2.5 max-[760px]:pb-[90px]";
export const footerText = "text-[#7f8778]";

// Text
export const pageTitle =
  "mt-[18px] mb-3.5 font-display text-[42px]/[1.15] wrap-anywhere max-[550px]:text-[32px]";
export const title = "my-3.5 font-display text-[25px]/[1.25] tracking-[-0.9px]";
export const sectionTitle = cn(title, "mt-10");
export const subtitle = "mt-[25px] mb-[15px] font-display text-[25px]/[normal]";
/** Headings in the home page dialogs. */
export const dialogSubtitle = "my-[15px] font-display text-[21px]/[normal]";
export const eyebrow =
  "flex items-center gap-[9px] text-[9px] font-semibold tracking-[2.2px] text-moss";
export const bodyText =
  "max-w-[68ch] whitespace-pre-wrap wrap-anywhere text-soft";

// Actions
const button =
  "inline-flex items-center justify-center gap-3.5 rounded-[5px] border px-[23px] py-[15px] font-medium whitespace-nowrap shadow-field transition duration-200 hover:-translate-y-px";
const dark = "border-transparent bg-forest text-white hover:bg-forest-light";
const outline = "border-leaf bg-cream text-ink";
const regular = `${button} text-[14px]`;
const small = `${button} text-[12px]`;
const dialog = `${small} max-[760px]:px-[15px] max-[760px]:py-3 max-[760px]:text-[10px]`;
export const darkButton = `${regular} ${dark}`;
export const outlineButton = `${regular} ${outline}`;
/** The home page uses smaller buttons, and smaller ones again in its dialogs. */
export const smallDarkButton = `${small} ${dark}`;
export const smallOutlineButton = `${small} ${outline}`;
export const dialogDarkButton = `${dialog} ${dark}`;
export const dialogOutlineButton = `${dialog} ${outline}`;
const link = "inline-flex items-center gap-2 py-2 text-ink hover:underline";
export const textLink = `${link} text-[14px]`;
export const smallTextLink = `${link} text-[11px]`;
export const actions =
  "mt-[23px] flex flex-wrap items-center gap-2.5 max-[760px]:gap-2 max-[760px]:[&>.border]:px-[15px] max-[760px]:[&>.border]:py-3";

// Forms
const control =
  "w-full min-w-0 rounded-[4px] border border-frame bg-cream text-ink shadow-field";
export const formCard =
  "mt-[25px] max-w-[720px] rounded-[8px] border border-frame bg-panel px-[30px] shadow-card pt-2.5 pb-[30px] max-[550px]:px-5 max-[550px]:pt-[5px] max-[550px]:pb-5";
export const fields =
  "mt-5 grid grid-cols-2 gap-[15px] max-[760px]:gap-3 max-[550px]:grid-cols-1";
export const field = "flex flex-col gap-[7px] text-label";
export const input = `${control} p-[11px] text-[12px]`;
export const textarea = `${control} min-h-[95px] resize-y p-3`;
export const search =
  "my-[25px] grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-[17px] max-[900px]:grid-cols-2 max-[550px]:grid-cols-1 max-[550px]:gap-3.5";
export const shortSearch =
  "my-[25px] grid grid-cols-[1fr_1fr_auto] items-end gap-[17px] max-[550px]:grid-cols-1 max-[550px]:gap-3.5";
export const searchField = "flex flex-col gap-2 text-[#78866c]";
export const searchInput = `${control} p-[13px]`;

// Blocks
export const status =
  "my-5 rounded-[5px] border border-[#d8e0cb] bg-sage p-[18px] shadow-field whitespace-pre-wrap [&[role=alert]]:text-alert";
export const empty =
  "mt-5 rounded-[6px] bg-[#eef1e7] p-[35px] text-center shadow-card";
export const grid =
  "mt-[30px] grid grid-cols-3 gap-6 max-[900px]:grid-cols-2 max-[550px]:grid-cols-1";
export const card =
  "flex min-w-0 flex-col overflow-hidden rounded-[8px] border border-[#e0e5d6] bg-[#fffef9] shadow-card";
export const cardBody = "flex flex-1 flex-col gap-2.5 p-[22px]";
export const cardText =
  "leading-[1.8] whitespace-pre-wrap wrap-anywhere text-soft";
export const cardFooter =
  "mt-auto flex items-center justify-between gap-3 border-t border-line pt-[15px]";
export const cardButton = cn(button, dark, "px-[11px] py-[11px] text-[14px]");
export const lines = "mt-5";
export const line =
  "flex justify-between gap-[25px] border-b border-line py-[22px]";
export const lineText = "mt-1.5 text-soft";
export const request =
  "my-5 rounded-[7px] border border-frame bg-[#fffef9] p-[25px] shadow-card max-[550px]:p-5 max-[550px]:[&_button.border]:px-3";
export const requestTitle = "my-2.5 font-display text-[25px]/[normal]";
export const requestText = "leading-[1.8] text-soft";
