"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import type { Category, Rental, WeddingPlan } from "@acme/api/weddings/domain";
import type { SupplierAdvice } from "@acme/api/weddings/marketplace";
import {
  categories,
  initialPlan,
  installments,
  mapsLink,
  money,
  photo,
  readWeddingPlan,
  rentals,
  safePlaceUrl,
  suggestBundle,
  suitsGuests,
  totalFor,
  uberLink,
} from "@acme/api/weddings/domain";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { AccountLinks, JoinSection } from "./account-links";
import AccountPanel from "./account-panel";
import SupplierSuggestions from "./supplier-suggestions";

interface Message {
  role: "user" | "assistant";
  text: string;
  model?: string;
  advice?: SupplierAdvice;
}
interface Place {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  googleMapsUri?: string;
  attributions?: { provider?: string; providerUri?: string }[];
}
async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/weddings/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok)
    throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data;
}
function Icon({
  name,
  size = 20,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const paths: Record<string, React.ReactNode> = {
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    pin: (
      <>
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    arrow: (
      <>
        <path d="M4 12h16m-6-6 6 6-6 6" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM21 2v4m-2-2h4" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4m10-4v4M3 11h18" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-3a7 7 0 0 1 14 0v3m1-17a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    bag: (
      <>
        <rect x="4" y="7" width="16" height="14" rx="2" />
        <path d="M8 7V5a4 4 0 0 1 8 0v2" />
      </>
    ),
    flower: (
      <>
        <path d="M12 9c-8-11-14 2-4 4-8 8 4 14 6 4 10 4 12-9 2-8 4-9-9-12-7-2" />
        <circle cx="12" cy="12" r="2" />
      </>
    ),
    car: (
      <>
        <path d="m5 6-3 7v6h3v-3h14v3h3v-6l-3-7H5ZM2 12h20M6 6l1-3h10l1 3" />
        <path d="M6 13v1m12-1v1" />
      </>
    ),
    dress: <path d="m8 3 4 3 4-3 1 6-3 3 6 10H4l6-10-3-3 1-6Z" />,
    venue: (
      <>
        <path d="m2 9 10-7 10 7M4 8v13h16V8M9 21v-7h6v7M8 10h1m6 0h1" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
  };
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.spark}
    </svg>
  );
}
export default function WeddingApp({
  discordEnabled,
}: {
  discordEnabled: boolean;
}) {
  const [plan, setPlan] = useState<WeddingPlan>(initialPlan);
  const [cloudPlanId, setCloudPlanId] = useState<string>();
  const [ready, setReady] = useState(false);
  const [category, setCategory] = useState<Category>("All rentals");
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sort, setSort] = useState("recommended");
  const [dialog, setDialog] = useState<"plan" | "ai" | "map" | null>(null);
  const [detail, setDetail] = useState<Rental | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [model, setModel] = useState("auto");
  const [models, setModels] = useState<
    { id: string; provider: string; model: string }[]
  >([]);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "A beautiful day starts with an idea. Tell me about your celebration — the atmosphere, the people, and the little things you love. I will find suppliers who fit.",
    },
  ]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [placeQuery, setPlaceQuery] = useState("Wedding venues in Istanbul");
  const requestKey = useRef("");
  const latestMessage = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      const stored = readWeddingPlan(
        JSON.parse(localStorage.getItem("wedtopia.plan.v1") ?? "null"),
      );
      if (stored) setPlan(stored);
      const saved = JSON.parse(
        localStorage.getItem("wedtopia.favorites.v1") ?? "[]",
      ) as unknown;
      if (Array.isArray(saved))
        setFavorites(
          saved.filter((id): id is string => typeof id === "string"),
        );
    } catch {
      /* An unavailable or corrupted local store starts with a fresh plan. */
    }
    setReady(true);
    void api<{ models: typeof models }>("models")
      .then((data) => setModels(data.models))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("wedtopia.plan.v1", JSON.stringify(plan));
        requestKey.current = "";
      } catch {
        setNotice(
          "Device storage is unavailable. Export your plan to keep it.",
        );
      }
  }, [plan, ready]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(
          "wedtopia.favorites.v1",
          JSON.stringify(favorites),
        );
      } catch {
        /* The session remains usable without storage. */
      }
  }, [favorites, ready]);
  useEffect(() => {
    // The profile menu links here from every page.
    const showFavorites = () => {
      if (window.location.hash !== "#favorites") return;
      setOnlyFavorites(true);
      setCategory("All rentals");
      setSearch("");
      document.getElementById("favorites")?.scrollIntoView();
      // Without the hash, choosing the link again works again.
      window.history.replaceState(null, "", window.location.pathname);
    };
    showFavorites();
    window.addEventListener("hashchange", showFavorites);
    return () => window.removeEventListener("hashchange", showFavorites);
  }, []);
  useEffect(() => {
    const modal = modalRef.current;
    if (dialog || detail) {
      if (!modal?.open) modal?.showModal();
    } else modal?.close();
  }, [dialog, detail]);
  useEffect(() => {
    // Long answers start at their first line instead of below the fold.
    const latest = latestMessage.current;
    if (latest?.parentElement && messages.length > 1)
      latest.parentElement.scrollTop =
        latest.offsetTop - latest.parentElement.offsetTop;
  }, [messages]);
  useEffect(() => {
    if (notice) {
      const timeout = setTimeout(() => setNotice(""), 10000);
      return () => clearTimeout(timeout);
    }
  }, [notice]);
  const update = <K extends keyof WeddingPlan>(key: K, value: WeddingPlan[K]) =>
    setPlan((p) => ({ ...p, [key]: value }));
  const total = totalFor(plan.rentalIds);
  const selected = rentals.filter((r) => plan.rentalIds.includes(r.id));
  const shown = rentals
    .filter(
      (r) =>
        (category === "All rentals" || r.category === category) &&
        (!onlyFavorites || favorites.includes(r.id)) &&
        `${r.name} ${r.city} ${r.area} ${r.category}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "price"
        ? a.price - b.price
        : sort === "capacity"
          ? b.capacity - a.capacity
          : 0,
    );
  function toggleRental(r: Rental) {
    if (
      !plan.rentalIds.includes(r.id) &&
      (r.city !== plan.city || !suitsGuests(r, plan.guests))
    ) {
      setNotice(
        "This rental does not match your city or guest count. Update your wedding preferences first.",
      );
      return;
    }
    update(
      "rentalIds",
      plan.rentalIds.includes(r.id)
        ? plan.rentalIds.filter((id) => id !== r.id)
        : [...plan.rentalIds, r.id],
    );
  }
  function autoBundle() {
    const bundle = suggestBundle(plan);
    update(
      "rentalIds",
      bundle.map((r) => r.id),
    );
    setDialog("plan");
    setNotice(
      bundle.length
        ? "A sample bundle matched to your city, guests and budget. Review each rental before requesting."
        : "No matching bundle was found. Try a higher budget or a smaller guest count.",
    );
  }
  async function send(message = input) {
    if (!message.trim() || busy) return;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", text: message }]);
    // A follow-up is about the same day, unless it says otherwise.
    const last = messages.filter((m) => m.advice).at(-1)?.advice?.search;
    try {
      const answer = await api<SupplierAdvice & { model: string }>("ai", {
        message,
        plan: last
          ? { ...plan, city: last.city, date: last.day, guests: last.guests }
          : plan,
        model,
        history: messages.slice(-10).map(({ role, text, advice }) => ({
          role,
          text: [
            text,
            ...(advice?.suggestions.map((s) => s.best.title) ?? []),
          ].join("\n"),
        })),
      });
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: answer.text,
          model: answer.model,
          advice: answer,
        },
      ]);
    } catch (error) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: (error as Error).message },
      ]);
    } finally {
      setBusy(false);
    }
  }
  async function saveCloud() {
    setBusy(true);
    try {
      const result = await api<{ plan: { id: string } }>("plans", {
        ...plan,
        id: cloudPlanId,
      });
      setCloudPlanId(result.plan.id);
      setNotice("Your wedding plan is saved to your account.");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function requestRentals() {
    setBusy(true);
    try {
      requestKey.current ||= crypto.randomUUID();
      const data = await api<{ request: { id: string } }>("requests", {
        plan,
        idempotencyKey: requestKey.current,
      });
      setNotice(
        `Sample request ${data.request.id.slice(0, 8)} received. Awaiting supplier confirmation. No payment was taken.`,
      );
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function exportPlan() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            ...plan,
            total,
            currency: "TRY",
            status: "draft",
            rentals: selected,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "our-wedtopia-plan.json";
    link.click();
    URL.revokeObjectURL(url);
  }
  function close() {
    setDialog(null);
    setDetail(null);
  }
  return (
    <main className={ui.site}>
      <div className="bg-mist flex min-h-[34px] items-center justify-center gap-2.5 text-[10px] tracking-[0.35px] max-[760px]:min-h-[29px] max-[760px]:text-[9px]">
        A little less planning. A lot more celebrating.{" "}
        <span className="max-[760px]:hidden">
          Meet your wedding, beautifully together.
        </span>
        <span
          className="ml-5 text-[19px] max-[760px]:hidden"
          aria-hidden="true"
        >
          ✧
        </span>
      </div>
      <header className="bg-cream shadow-card relative flex h-24 items-center justify-between gap-[25px] px-[calc(5%+max(0px,50%-720px))] max-[760px]:h-[77px] max-[760px]:gap-3 max-[760px]:has-[[data-signed-out]]:h-auto max-[760px]:has-[[data-signed-out]]:flex-wrap max-[760px]:has-[[data-signed-out]]:py-3.5">
        <a className={ui.logo} href="/weddings" aria-label="Wedtopia home">
          <span className="relative mr-1 border-b border-[#adb998] text-[38px]/[1] italic max-[760px]:text-[29px]/[1]">
            w
            <span className="absolute -top-[9px] -right-1.5 text-[15px] text-[#a98d58]">
              ✧
            </span>
          </span>
          wedtopia<span className="-ml-2.5 text-[#ac855a]">.</span>
        </a>
        <nav
          className="flex items-center gap-8 text-[12px] max-[1050px]:gap-[18px] max-[760px]:ml-auto"
          aria-label="Main navigation"
        >
          <Link className="max-[760px]:hidden" href="/places">
            Places
          </Link>
          <Link className="max-[760px]:hidden" href="/bands">
            Bands
          </Link>
          <Link className="max-[760px]:hidden" href="/shops">
            Shops
          </Link>
          <Link className="max-[760px]:hidden" href="/cart">
            Cart
          </Link>
          <Link className="max-[760px]:hidden" href="/weddings/marketplace">
            My requests
          </Link>
          {/* The button in the picture below leads to the same place. */}
          <a
            className="border-ink border-b py-3 max-[1400px]:hidden"
            href="#discover"
          >
            Discover rentals
          </a>
          <button
            className="py-3 max-[760px]:text-[11px]"
            onClick={() => setDialog("plan")}
          >
            My wedding <span className={ui.count}>{selected.length}</span>
          </button>
        </nav>
        <button
          className={cn(ui.smallDarkButton, "max-[1400px]:hidden")}
          onClick={() => setDialog("ai")}
        >
          <Icon name="spark" size={16} /> Your wedding, imagined
        </button>
        <AccountLinks home />
      </header>
      <section className="relative mx-[22px] h-[540px] overflow-hidden rounded-[7px] text-white max-[760px]:mx-3 max-[760px]:h-[500px] min-[1500px]:mx-auto min-[1500px]:h-[590px] min-[1500px]:max-w-[1440px]">
        <img
          className="size-full object-cover object-[center_58%] max-[760px]:object-[62%_center]"
          src={photo("photo-1519741497674-611481863552", 2200)}
          alt="Wedding bouquet and bridal details in warm garden light"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(18,34,26,0.77),rgba(22,31,24,0.15)_78%)] max-[760px]:bg-[linear-gradient(90deg,#172b24ba,#182d2466)]" />
        <div className="absolute top-[62px] left-[6%] max-[760px]:top-[57px] max-[760px]:left-[7%] min-[1500px]:top-[82px] min-[1500px]:left-[8%]">
          <span
            className={cn(
              ui.eyebrow,
              "text-white max-[760px]:text-[8px] max-[760px]:tracking-[1.8px]",
            )}
          >
            FOR YOUR ONCE-IN-A-LIFETIME
          </span>
          <h1 className="font-display my-[22px] text-[76px]/[0.99] tracking-[-2.3px] max-[760px]:text-[65px]/[0.99]">
            A day that’s
            <br />
            entirely <em className="font-normal">yours.</em>
          </h1>
          <p className="mb-[25px] text-[13px] leading-[1.9] tracking-[0.1px] text-[#eee] max-[760px]:max-w-[285px] max-[760px]:text-[12px]">
            The perfect place. The thoughtful details. The way you feel.
            <br /> Bring it all together, without the overwhelm.
          </p>
          <a
            className={cn(
              ui.smallOutlineButton,
              "border-transparent bg-[#fffdf6]",
            )}
            href="#discover"
          >
            Find your something special <Icon name="arrow" size={18} />
          </a>
          <div className="mt-[29px] flex items-center gap-3 text-[10px] tracking-[0.5px] text-[#e0e5d9] max-[760px]:text-[8px]">
            <span className="h-px w-[25px] bg-[#dce3d0]" /> Beautifully
            borrowed. Unforgettable forever.
          </div>
        </div>
        <div className="absolute right-[5%] bottom-[65px] border-l border-[#ffffff60] pl-5 max-[1050px]:right-[8%] max-[760px]:hidden">
          <span className="text-[8px] tracking-[2px]">THE WEDTOPIA WAY</span>
          <p className="font-display mt-[9px] text-[23px]/[1.3] italic">
            One beautiful vision.
            <br />
            Every little detail.
          </p>
          <span className="absolute -top-[45px] -right-[25px] text-[70px] text-[#e9e7c7] opacity-80">
            ✳
          </span>
        </div>
      </section>
      <section
        className="relative z-1 mx-auto -mt-[30px] max-w-[1110px] px-[25px] max-[760px]:-mt-[23px]"
        aria-label="Wedding preferences"
      >
        <form
          className="shadow-float flex items-center justify-between gap-[15px] rounded-[6px] border border-[#ece9de] bg-[#fffefa] px-5 py-[19px] max-[1050px]:gap-2.5 max-[760px]:grid max-[760px]:grid-cols-[1fr_1fr] max-[760px]:gap-x-3 max-[760px]:gap-y-[19px] max-[760px]:p-[17px]"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(plan.city);
            document
              .getElementById("discover")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          <label className="border-line flex flex-1 items-center gap-3.5 border-r pr-6 pl-2 max-[1050px]:pr-2.5 max-[760px]:gap-[9px] max-[760px]:border-0 max-[760px]:pr-[9px] max-[760px]:pl-0">
            <Icon name="pin" className="shrink-0 text-[#818c77]" />
            <span className="flex w-full flex-col gap-[5px]">
              <small className="text-[8px] tracking-[1.4px] whitespace-nowrap text-[#7e8279] max-[1050px]:text-[7px] max-[1050px]:tracking-[0.8px]">
                WHERE’S THE CELEBRATION?
              </small>
              <select
                className="w-full min-w-0 text-[12px] outline-offset-1 max-[760px]:text-[11px]"
                value={plan.city}
                onChange={(e) => update("city", e.target.value)}
              >
                <option>Istanbul</option>
                <option>Izmir</option>
              </select>
            </span>
          </label>
          <label className="border-line flex flex-1 items-center gap-3.5 border-r pr-6 pl-2 max-[1050px]:pr-2.5 max-[760px]:gap-[9px] max-[760px]:border-r-0 max-[760px]:border-l max-[760px]:pr-[9px] max-[760px]:pl-3">
            <Icon name="calendar" className="shrink-0 text-[#818c77]" />
            <span className="flex w-full flex-col gap-[5px]">
              <small className="text-[8px] tracking-[1.4px] whitespace-nowrap text-[#7e8279] max-[1050px]:text-[7px] max-[1050px]:tracking-[0.8px]">
                YOUR SPECIAL DATE
              </small>
              <input
                className="w-full min-w-0 text-[12px] outline-offset-1 max-[760px]:text-[11px]"
                aria-label="Wedding date"
                type="date"
                value={plan.date}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => update("date", e.target.value)}
                required
              />
            </span>
          </label>
          <label className="border-line flex flex-1 items-center gap-3.5 border-r pr-6 pl-2 max-[1050px]:pr-2.5 max-[760px]:gap-[9px] max-[760px]:border-t max-[760px]:border-r-0 max-[760px]:pt-3 max-[760px]:pr-[9px] max-[760px]:pl-0">
            <Icon name="users" className="shrink-0 text-[#818c77]" />
            <span className="flex w-full flex-col gap-[5px]">
              <small className="text-[8px] tracking-[1.4px] whitespace-nowrap text-[#7e8279] max-[1050px]:text-[7px] max-[1050px]:tracking-[0.8px]">
                YOUR FAVORITE PEOPLE
              </small>
              <input
                className="w-full max-w-[120px] min-w-0 text-[12px] outline-offset-1 max-[760px]:text-[11px]"
                aria-label="Number of guests"
                type="number"
                min="2"
                max="2000"
                value={plan.guests}
                onChange={(e) => update("guests", Number(e.target.value))}
                required
              />
            </span>
          </label>
          <button
            className={cn(
              ui.smallDarkButton,
              "max-[760px]:self-end max-[760px]:px-2.5 max-[760px]:py-[13px] max-[760px]:text-[11px]",
            )}
            type="submit"
          >
            <Icon name="search" size={18} /> Let’s find it
          </button>
        </form>
      </section>
      <section className="mx-auto mt-[23px] mb-[63px] flex max-w-[1200px] justify-center gap-11 px-[30px] text-[10px] text-[#697262] max-[1050px]:gap-[22px] max-[760px]:mt-[22px] max-[760px]:mb-10 max-[760px]:flex-wrap max-[760px]:gap-[18px] max-[760px]:px-4 max-[760px]:text-[8px]">
        <span className="flex items-center gap-[7px]">
          <Icon name="check" size={16} className="max-[760px]:w-3" /> Every
          detail in one place
        </span>
        <span className="flex items-center gap-[7px]">
          <Icon name="heart" size={16} className="max-[760px]:w-3" /> More
          meaning, less excess
        </span>
        <span className="flex items-center gap-[7px]">
          <Icon name="bag" size={16} className="max-[760px]:w-3" /> A plan that
          fits your budget
        </span>
        <span className="flex items-center gap-[7px] text-[9px] text-[#a18e72] max-[1050px]:hidden">
          A curated sample collection
        </span>
      </section>
      <JoinSection />
      <section
        className="mx-auto max-w-[1280px] scroll-mt-[25px] px-[5%] pb-[65px] max-[760px]:pb-10"
        id="discover"
      >
        <nav
          className="mb-[30px] flex flex-wrap gap-x-6 gap-y-3"
          aria-label="Book real suppliers"
        >
          <Link className={ui.smallTextLink} href="/places">
            Rent a wedding place →
          </Link>
          <Link className={ui.smallTextLink} href="/bands">
            Book a band or DJ →
          </Link>
          <Link className={ui.smallTextLink} href="/shops?category=Flowers">
            Order bouquets &amp; flowers →
          </Link>
          <Link className={ui.smallTextLink} href="/shops?category=Catering">
            Agree a menu with caterers →
          </Link>
          <Link className={ui.smallTextLink} href="/shops?category=Pastry">
            Find your cake &amp; pastry shop →
          </Link>
          <Link className={ui.smallTextLink} href="/register">
            Register your business →
          </Link>
        </nav>
        <div className="flex items-center justify-between gap-5 max-[760px]:block">
          <div>
            <span className={cn(ui.eyebrow, "max-[760px]:text-[8px]")}>
              THE PIECES OF YOUR PERFECT DAY
            </span>
            <h2 className="font-display my-3.5 text-[38px]/[1.15] tracking-[-0.9px] max-[1050px]:text-[32px]/[1.15] max-[760px]:max-w-[320px] max-[760px]:text-[33px]/[1.15]">
              Fall in love with the{" "}
              <em className="font-normal">possibilities.</em>
            </h2>
            <p className="text-soft my-3 text-[12px] max-[760px]:text-[11px]">
              From the first “wow” to the last dance. Find what feels like you.
            </p>
          </div>
          <button
            className={cn(
              ui.textLink,
              "mt-[43px] whitespace-nowrap max-[1050px]:text-[9px] max-[760px]:mt-0 max-[760px]:text-[10px]",
            )}
            onClick={() => setDialog("map")}
          >
            <Icon name="pin" size={17} /> Explore on Google Maps{" "}
            <Icon name="arrow" size={16} />
          </button>
        </div>
        <div
          className="border-line flex flex-wrap gap-2.5 border-b pt-[26px] pb-6 max-[1050px]:gap-[7px] max-[760px]:-mr-[5vw] max-[760px]:flex-nowrap max-[760px]:overflow-auto max-[760px]:pt-[19px] max-[760px]:pr-[5vw] max-[760px]:pb-[18px] max-[760px]:[scrollbar-width:none]"
          role="group"
          aria-label="Rental category"
        >
          {categories.map((c, i) => (
            <button
              key={c}
              className={cn(
                "shadow-field flex flex-1 items-center justify-center gap-[9px] rounded-[5px] border px-[15px] py-3 text-[11px] whitespace-nowrap max-[1050px]:flex-initial max-[1050px]:p-2.5 max-[1050px]:text-[10px] max-[760px]:shrink-0 max-[760px]:px-3.5 max-[760px]:py-[11px]",
                category === c
                  ? "border-[#849776] bg-[#e8eddf] text-[#304a35]"
                  : "bg-cream border-[#e0e3d8] text-[#6d7467] hover:bg-[#edf0e6]",
              )}
              onClick={() => setCategory(c)}
            >
              <Icon
                name={
                  [
                    "spark",
                    "venue",
                    "car",
                    "bag",
                    "flower",
                    "dress",
                    "users",
                    "flower",
                    "users",
                    "heart",
                  ][i]!
                }
                size={19}
                className="max-[760px]:w-4"
              />
              {c}
            </button>
          ))}
        </div>
        <div
          className="mt-6 mb-[22px] flex items-center justify-between text-[11px] max-[760px]:my-[18px] max-[760px]:items-start max-[760px]:gap-3"
          id="favorites"
        >
          <span className="font-medium max-[760px]:max-w-[160px] max-[760px]:text-[10px]">
            {onlyFavorites
              ? "Your saved favorites"
              : category === "All rentals"
                ? "A few things we think you’ll love"
                : `Discover ${category.toLowerCase()}`}{" "}
            <small className="ml-1 text-[80%] font-normal text-[#909587]">
              ({shown.length})
            </small>
          </span>
          <div className="flex items-center gap-[17px]">
            <button
              className={cn(
                ui.smallTextLink,
                "aria-pressed:[&_svg]:fill-current",
              )}
              aria-pressed={onlyFavorites}
              onClick={() => setOnlyFavorites(!onlyFavorites)}
            >
              <Icon name="heart" size={16} /> Saved favorites
            </button>
            <label className="flex items-center gap-2 text-[#89917f] max-[760px]:hidden">
              <Icon name="search" size={16} />
              <input
                className="text-ink w-[150px] py-[7px] text-[10px]"
                aria-label="Search rentals"
                placeholder="Find a little magic…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              className="max-w-[130px] text-[10px] text-[#64705f] max-[760px]:w-[115px] max-[760px]:text-[9px]"
              aria-label="Sort rentals"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recommended">Recommended</option>
              <option value="price">Price: low to high</option>
              <option value="capacity">Guest capacity</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-x-[26px] gap-y-[34px] max-[1050px]:gap-x-[18px] max-[1050px]:gap-y-[25px] max-[760px]:grid-cols-2 max-[760px]:gap-x-[15px] max-[760px]:gap-y-[26px]">
          {shown.map((r, index) => (
            <article className="min-w-0" key={r.id}>
              <div className="shadow-card relative aspect-[1.5] overflow-hidden rounded-[6px] bg-[#e1e6d8] max-[760px]:aspect-[1/1.1]">
                <button
                  className="group size-full"
                  aria-label={`View ${r.name}`}
                  onClick={() => setDetail(r)}
                >
                  <img
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    src={photo(r.image, 800)}
                    alt={r.name}
                    loading={index > 2 ? "lazy" : "eager"}
                  />
                </button>
                <span className="shadow-field pointer-events-none absolute bottom-[13px] left-[13px] rounded-[3px] bg-[#fffef5ec] px-[9px] py-1.5 text-[8px] tracking-[0.1px] max-[760px]:bottom-[7px] max-[760px]:left-[7px] max-[760px]:max-w-[calc(100%-14px)] max-[760px]:px-1.5 max-[760px]:py-[5px] max-[760px]:text-[7px]">
                  {r.tag}
                </span>
                <button
                  className="shadow-field absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-[#fffdf5ee] text-[#4c5b47] max-[760px]:top-[7px] max-[760px]:right-[7px] max-[760px]:size-7"
                  aria-label={`${favorites.includes(r.id) ? "Unsave" : "Save"} ${r.name}`}
                  aria-pressed={favorites.includes(r.id)}
                  onClick={() =>
                    setFavorites((ids) =>
                      ids.includes(r.id)
                        ? ids.filter((id) => id !== r.id)
                        : [...ids, r.id],
                    )
                  }
                >
                  <Icon
                    name="heart"
                    size={18}
                    className={cn(
                      "max-[760px]:w-[15px]",
                      favorites.includes(r.id) &&
                        "fill-[#a87164] stroke-[#a87164]",
                    )}
                  />
                </button>
              </div>
              <div className="mt-[15px] mb-[7px] flex justify-between gap-1.5 text-[8px] text-[#858c7e] max-[760px]:mt-2.5 max-[760px]:mb-1.5 max-[760px]:block max-[760px]:text-[7px]">
                <span className="tracking-[1px] uppercase">{r.category}</span>
                <span className="flex items-center gap-[3px] max-[760px]:mt-1">
                  <Icon name="pin" size={12} /> {r.area}, {r.city}
                </span>
              </div>
              <button
                className="font-display text-left text-[22px]/[1.25] tracking-[-0.35px] max-[760px]:text-[19px]/[1.25]"
                onClick={() => setDetail(r)}
              >
                {r.name}
              </button>
              <p className="mt-[7px] mb-3.5 truncate text-[10px] text-[#888b80] max-[760px]:mb-2.5 max-[760px]:text-[9px]">
                {r.category === "Venues"
                  ? `Room for ${r.capacity} of your favorite people`
                  : r.description.split(".")[0]}
              </p>
              <div className="border-line flex items-center justify-between border-t pt-3">
                <span>
                  <strong className="text-[13px] font-medium max-[760px]:text-[11px]">
                    {money(r.price)}
                  </strong>
                  <small className="text-[9px] text-[#909587] max-[760px]:text-[8px]">
                    {" "}
                    / day
                  </small>
                </span>
                <button
                  aria-label={`${plan.rentalIds.includes(r.id) ? "Remove" : "Add"} ${r.name} ${plan.rentalIds.includes(r.id) ? "from" : "to"} wedding plan`}
                  className={cn(
                    "bg-cream shadow-field grid size-7 place-items-center rounded-full border border-[#d8dfcf] text-[21px] text-[#68785a] max-[760px]:size-6",
                    plan.rentalIds.includes(r.id) && "bg-[#e6ecdd]",
                  )}
                  onClick={() => toggleRental(r)}
                >
                  {plan.rentalIds.includes(r.id) ? (
                    <Icon name="check" size={17} />
                  ) : (
                    "+"
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
        {!shown.length && (
          <div className={ui.empty}>
            <Icon name="flower" size={36} className="mx-auto" />
            <h3 className="font-display text-[25px]/[normal]">
              A little more room to discover
            </h3>
            <p className="m-[15px]">
              Try another category or save a few favorites to make this space
              yours.
            </p>
            <button
              className={ui.smallDarkButton}
              onClick={() => {
                setCategory("All rentals");
                setOnlyFavorites(false);
                setSearch("");
              }}
            >
              See the collection
            </button>
          </div>
        )}
      </section>
      <section className="bg-sage shadow-card mx-auto mb-[66px] grid max-w-[1140px] grid-cols-[1fr_1.05fr] overflow-hidden rounded-[7px] border border-[#e3e7d7] max-[1050px]:mx-[5%] max-[760px]:mb-10 max-[760px]:grid-cols-1">
        <div className="relative min-h-[370px] max-[760px]:min-h-[250px]">
          <img
            className="absolute size-full object-cover brightness-[0.82]"
            src={photo("photo-1519225421980-715cb0215aed", 900)}
            alt="Wedding flowers and thoughtful table details"
            loading="lazy"
          />
          <span className="font-display absolute bottom-7 left-[34px] -rotate-5 text-[30px]/[1.3] text-white max-[760px]:text-[28px]/[1.3]">
            a little inspiration
            <br />
            <em className="font-normal">a lot of you.</em>
          </span>
        </div>
        <div className="px-[42px] pt-[42px] pb-[35px] max-[1050px]:p-[30px] max-[760px]:p-[29px]">
          <span className={ui.eyebrow}>
            <Icon name="spark" size={16} /> YOUR PERSONAL WEDDING MUSE
          </span>
          <h2 className="font-display my-3.5 text-[35px]/[1.15] tracking-[-0.9px] max-[760px]:text-[32px]/[1.15]">
            Your ideas.
            <br />
            <em className="font-normal">Beautifully brought together.</em>
          </h2>
          <p className="my-[17px] text-[11px] leading-[1.9] text-[#7d8574]">
            A garden party under the stars? A timeless city celebration? Tell
            our wedding assistant what you love, and find the places and details
            that belong together.
          </p>
          <div className="mb-6 flex flex-wrap gap-[7px]">
            <span className="rounded-[20px] border border-[#d5dcc8] px-[9px] py-[5px] text-[8px] text-[#6e7c61]">
              Thoughtful rental pairings
            </span>
            <span className="rounded-[20px] border border-[#d5dcc8] px-[9px] py-[5px] text-[8px] text-[#6e7c61]">
              Made for your budget
            </span>
            <span className="rounded-[20px] border border-[#d5dcc8] px-[9px] py-[5px] text-[8px] text-[#6e7c61]">
              Inspired by you
            </span>
          </div>
          <button
            className={ui.smallDarkButton}
            onClick={() => setDialog("ai")}
          >
            Let’s dream it up <Icon name="spark" size={17} />
          </button>
          <button
            className={cn(ui.smallTextLink, "mt-2 flex text-[10px]")}
            onClick={autoBundle}
          >
            Or build a sample bundle <Icon name="arrow" size={15} />
          </button>
        </div>
      </section>
      <section className="border-t border-[#e7e4da] bg-[#f0ede5] px-5 pt-[50px] pb-[60px] text-center max-[760px]:py-[37px]">
        <span className="text-[8px] tracking-[2px] text-[#8d907d]">
          LESS TO OWN. MORE TO REMEMBER.
        </span>
        <h2 className="font-display my-[21px] text-[44px]/[1.15] tracking-[-0.9px] max-[760px]:text-[38px]/[1.15]">
          Borrow the details.
          <br />
          <em className="font-normal">Keep the memories.</em>
        </h2>
        <p className="mb-[22px] text-[11px] text-[#868a7b]">
          A celebration that feels good, in every sense.
        </p>
        <button
          className={ui.smallOutlineButton}
          onClick={() => setDialog("plan")}
        >
          Make it yours <Icon name="arrow" size={17} />
        </button>
      </section>
      <footer className={ui.footer}>
        <a
          className={cn(ui.logo, "text-[28px] max-[760px]:text-[28px]")}
          href="/weddings"
        >
          wedtopia<span className="-ml-2.5 text-[#ac855a]">.</span>
        </a>
        <p className={cn(ui.footerText, "text-[10px] max-[760px]:text-[9px]")}>
          For the day. For the memories. For you.
        </p>
        <span className="ml-auto text-[9px] text-[#93998b] max-[760px]:ml-0 max-[760px]:w-full">
          Thoughtfully planned, together. © {new Date().getFullYear()}
        </span>
      </footer>
      {selected.length > 0 && (
        <button
          className="bg-forest shadow-float fixed right-[25px] bottom-[23px] z-10 flex items-center gap-[18px] rounded-[8px] border border-[#65735d] px-5 py-3.5 text-white max-[760px]:right-[17px] max-[760px]:bottom-[17px] max-[760px]:gap-3 max-[760px]:px-[15px] max-[760px]:py-3"
          onClick={() => setDialog("plan")}
        >
          <Icon name="bag" size={19} />
          <span className="text-left text-[12px]">
            Your wedding{" "}
            <small className="block text-[9px] text-[#d1dac9]">
              {selected.length} details · {money(total)}
            </small>
          </span>
          <Icon name="arrow" size={18} />
        </button>
      )}
      {notice && (
        <div
          className="text-ink shadow-float fixed bottom-[25px] left-1/2 z-100 flex w-[calc(100%-40px)] max-w-[650px] -translate-x-1/2 items-center gap-5 rounded-[7px] border border-[#c9d1ba] bg-[#fffdf5] px-[22px] py-[18px] text-[12px] max-[760px]:bottom-[15px] max-[760px]:p-[15px] max-[760px]:text-[11px]"
          role="status"
        >
          {notice}
          <button
            className="ml-auto shrink-0"
            aria-label="Dismiss message"
            onClick={() => setNotice("")}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      <dialog
        ref={modalRef}
        className="bg-paper text-ink fixed m-auto max-h-[88vh] w-[calc(100%-30px)] max-w-[720px] overflow-auto rounded-[12px] border border-[#dfe3d5] p-[37px] shadow-[0_20px_100px_#102b3040] backdrop:bg-[#152b2366] backdrop:backdrop-blur-[5px] max-[760px]:max-h-[91vh] max-[760px]:px-[21px] max-[760px]:py-[29px]"
        onCancel={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <button
          className="shadow-field absolute top-[15px] right-[15px] z-1 grid size-8 place-items-center rounded-full border border-[#e1e5d7] bg-[#fffdf6]"
          aria-label="Close dialog"
          onClick={close}
        >
          <Icon name="close" />
        </button>
        {detail && (
          <>
            <img
              className="mb-[25px] h-[270px] w-full rounded-[6px] object-cover max-[760px]:h-[220px]"
              src={photo(detail.image)}
              alt={detail.name}
            />
            <span className={cn(ui.eyebrow, "max-[760px]:text-[8px]")}>
              {detail.category} · {detail.city}
            </span>
            <h2 className="font-display my-3.5 text-[36px]/[1.15] tracking-[-0.9px] max-[760px]:pr-5 max-[760px]:text-[30px]">
              {detail.name}
            </h2>
            <p className="mt-3 mb-5 text-[12px] leading-[1.8] text-[#7e8776]">
              {detail.description}
            </p>
            <div className="font-display my-5 text-[26px]/[normal]">
              {money(detail.price)}{" "}
              <small className="font-plain text-[12px]/[normal] text-[#8e9685]">
                / day · sample price
              </small>
            </div>
            <p className="mt-3 mb-5 text-[12px] leading-[1.8] text-[#7e8776]">
              Supplier confirmation is required for dates, sizing, deposits,
              cancellation terms and availability.
            </p>
            <div className={ui.actions}>
              <button
                className={ui.dialogDarkButton}
                onClick={() => toggleRental(detail)}
              >
                {plan.rentalIds.includes(detail.id)
                  ? "Remove from wedding"
                  : "Add to my wedding"}
              </button>
              <a
                className={ui.dialogOutlineButton}
                href={mapsLink(detail)}
                target="_blank"
                rel="noreferrer"
              >
                View area on Maps
              </a>
              {detail.category === "Venues" && (
                <a
                  className={ui.smallTextLink}
                  href={uberLink(detail)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Visit with Uber ↗
                </a>
              )}
            </div>
          </>
        )}
        {dialog === "plan" && (
          <>
            <span className={cn(ui.eyebrow, "max-[760px]:text-[8px]")}>
              YOUR DAY, TAKING SHAPE
            </span>
            <h2 className="font-display my-3.5 text-[36px]/[1.15] tracking-[-0.9px] max-[760px]:pr-5 max-[760px]:text-[30px]">
              A little plan.
              <br />
              <em className="font-normal">A beautiful beginning.</em>
            </h2>
            <p className="mt-3 mb-5 text-[12px] leading-[1.8] text-[#7e8776]">
              Draft saved on this device. Sample prices in TRY; no reservation
              or payment is made here.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-[15px] max-[760px]:gap-3">
              <label className={cn(ui.field, "text-[10px]")}>
                Your celebration
                <input
                  className={ui.input}
                  value={plan.names}
                  maxLength={120}
                  onChange={(e) => update("names", e.target.value)}
                />
              </label>
              <label className={cn(ui.field, "text-[10px]")}>
                The atmosphere
                <input
                  className={ui.input}
                  value={plan.style}
                  maxLength={200}
                  onChange={(e) => update("style", e.target.value)}
                />
              </label>
              <label className={cn(ui.field, "text-[10px]")}>
                Total rental budget (TRY)
                <input
                  className={ui.input}
                  type="number"
                  min="1000"
                  max="100000000"
                  value={plan.budget}
                  onChange={(e) =>
                    update("budget", Math.max(0, Number(e.target.value)))
                  }
                />
              </label>
              <label className={cn(ui.field, "text-[10px]")}>
                Split your estimate
                <select
                  className={ui.input}
                  value={plan.months}
                  onChange={(e) => update("months", Number(e.target.value))}
                >
                  {[1, 3, 6, 12].map((m) => (
                    <option key={m} value={m}>
                      {m === 1 ? "Pay in full" : `${m} monthly installments`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="border-line mt-[26px] border-t max-[760px]:mt-[18px]">
              {selected.map((r) => (
                <div
                  className="border-line flex items-center gap-3.5 border-b py-[13px] max-[760px]:gap-2"
                  key={r.id}
                >
                  <img
                    className="size-[49px] rounded-[4px] object-cover max-[760px]:h-10 max-[760px]:w-9"
                    src={photo(r.image, 150)}
                    alt=""
                  />
                  <span className="text-[12px] max-[760px]:text-[10px]">
                    {r.name}
                    <small className="block text-[9px] text-[#929984]">
                      {r.category}
                    </small>
                  </span>
                  <strong className="ml-auto text-[11px] font-medium max-[760px]:text-[10px]">
                    {money(r.price)}
                  </strong>
                  <button
                    className="p-[7px]"
                    aria-label={`Remove ${r.name}`}
                    onClick={() => toggleRental(r)}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
              {!selected.length && (
                <p className="py-5 text-[12px] text-[#8c957e]">
                  Your story starts with a detail. Add rentals from the
                  collection, or build a matched sample bundle.
                </p>
              )}
            </div>
            <button className={ui.textLink} onClick={autoBundle}>
              <Icon name="spark" size={16} /> Match a bundle to my preferences
            </button>
            <div className="mt-[23px] h-[5px] overflow-hidden rounded-[4px] bg-[#e6eadc]">
              <span
                className={cn(
                  "block h-full",
                  total > plan.budget ? "bg-[#ad4d36]" : "bg-[#798e65]",
                )}
                style={{
                  width: `${Math.min((total / Math.max(plan.budget, 1)) * 100, 100)}%`,
                }}
              />
            </div>
            <div className="mt-[11px] flex justify-between gap-[15px] text-[13px] max-[760px]:text-[11px]">
              <span>
                {money(total)}{" "}
                <small className="block text-[9px] text-[#88927c]">
                  of {money(plan.budget)} budget
                </small>
              </span>
              <strong className="text-[10px] font-medium max-[760px]:text-right max-[760px]:text-[9px]">
                {total > plan.budget
                  ? `${money(total - plan.budget)} over budget`
                  : `${money(plan.budget - total)} to dream with`}
              </strong>
            </div>
            <div className="shadow-field mt-5 flex items-center gap-[15px] rounded-[5px] bg-[#eef1e7] p-[17px] text-[12px]">
              <Icon name="calendar" className="shrink-0" />
              <span>
                {plan.months} payment{plan.months > 1 ? "s" : ""} starting at{" "}
                <strong>
                  {money(installments(total, plan.months)[0] ?? 0)}
                </strong>
                <small className="mt-[5px] block text-[9px] text-[#89947d]">
                  Estimate only, without interest or fees. Financing requires a
                  payment provider and supplier agreement.
                </small>
              </span>
            </div>
            <div className={ui.actions}>
              <button
                className={ui.dialogDarkButton}
                onClick={() => void saveCloud()}
                disabled={busy}
              >
                Save to account
              </button>
              <button className={ui.dialogOutlineButton} onClick={exportPlan}>
                Export draft
              </button>
              <button
                className={ui.dialogOutlineButton}
                disabled={busy || !selected.length || total > plan.budget}
                onClick={() => void requestRentals()}
              >
                Request availability
              </button>
            </div>
            <button
              className={ui.textLink}
              disabled={busy}
              onClick={() => {
                setCloudPlanId(undefined);
                setNotice("Your next save will create a separate celebration.");
              }}
            >
              Save next time as a new celebration
            </button>
            <AccountPanel
              discordEnabled={discordEnabled}
              onOpen={(saved, id) => {
                setPlan(saved);
                setCloudPlanId(id);
                setNotice("Your account plan is now open on this device.");
              }}
            />
          </>
        )}
        {dialog === "ai" && (
          <>
            <span className={cn(ui.eyebrow, "max-[760px]:text-[8px]")}>
              <Icon name="spark" size={17} /> THE WEDDING MUSE
            </span>
            <h2 className="font-display my-3.5 text-[36px]/[1.15] tracking-[-0.9px] max-[760px]:pr-5 max-[760px]:text-[30px]">
              Let’s make it <em className="font-normal">yours.</em>
            </h2>
            <p className="mt-3 mb-5 text-[12px] leading-[1.8] text-[#7e8776]">
              Describe your day. I will look through our places, bands,
              caterers, florists and more, and suggest who fits.
            </p>
            {models.length > 1 && (
              <label className={cn(ui.field, "my-5 text-[10px]")}>
                Your creative partner
                <select
                  className={cn(ui.input, "max-[760px]:text-[10px]")}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  <option value="auto">
                    Auto · lowest configured cost, least used on ties
                  </option>
                  {models.map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.provider} · {m.model}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div
              className="flex h-[max(270px,42vh)] flex-col gap-3.5 overflow-auto overscroll-contain p-1"
              aria-live="polite"
            >
              {messages.map((m, i) => (
                <div
                  className={cn(
                    "shadow-field max-w-[92%] scroll-mt-2 rounded-[8px] border p-[15px]",
                    m.role === "user"
                      ? "border-forest bg-forest self-end text-white"
                      : "self-start border-[#e3e8d9] bg-[#f0f3e9]",
                  )}
                  key={i}
                  ref={i === messages.length - 1 ? latestMessage : undefined}
                >
                  <small className="text-[8px] tracking-[1px] opacity-60">
                    {m.role === "user"
                      ? "YOU"
                      : models.length > 1 && m.model
                        ? m.model
                        : "WEDTOPIA"}
                  </small>
                  <p className="mt-[5px] text-[12px] leading-[1.8] whitespace-pre-wrap">
                    {m.text}
                  </p>
                  {m.advice && <SupplierSuggestions {...m.advice} />}
                </div>
              ))}
              {busy && (
                <p className="text-[12px] text-[#879677]">
                  Searching our suppliers… this can take a minute.
                </p>
              )}
            </div>
            <div className="my-[17px] flex flex-wrap gap-1.5">
              {[
                "A garden wedding with a live band and dinner",
                "A DJ and a wedding cake for 60 guests",
                "Flowers and violin music in Izmir",
              ].map((prompt) => (
                <button
                  className="bg-cream shadow-field rounded-[15px] border border-[#dce3ce] px-2.5 py-[7px] text-[9px] text-[#748565] max-[760px]:text-[8px]"
                  disabled={busy}
                  key={prompt}
                  onClick={() => void send(prompt)}
                >
                  {prompt} ↗
                </button>
              ))}
            </div>
            <form
              className="shadow-card flex gap-2.5 rounded-[6px] border border-[#d2dcc5] bg-[#fffdf7] p-[9px]"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <textarea
                className="text-ink w-full resize-none p-[7px] text-[12px]"
                aria-label="Message your wedding assistant"
                placeholder="Tell me what your dream day feels like…"
                value={input}
                maxLength={4000}
                onChange={(e) => setInput(e.target.value)}
                rows={2}
              />
              <button
                className={cn(ui.smallDarkButton, "self-center p-3")}
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
              >
                <Icon name="arrow" />
              </button>
            </form>
            <small className="mt-3 block text-[9px] text-[#8b957f]">
              Suggestions are written by an AI and can be wrong. Suppliers
              confirm prices and availability when you book.
            </small>
          </>
        )}
        {dialog === "map" && (
          <>
            <span className={cn(ui.eyebrow, "max-[760px]:text-[8px]")}>
              FIND YOUR PLACE
            </span>
            <h2 className="font-display my-3.5 text-[36px]/[1.15] tracking-[-0.9px] max-[760px]:pr-5 max-[760px]:text-[30px]">
              Somewhere <em className="font-normal">special.</em>
            </h2>
            <p className="mt-3 mb-5 text-[12px] leading-[1.8] text-[#7e8776]">
              Search real places with Google Maps. Search results are
              inspiration, not rental inventory.
            </p>
            <form
              className="flex gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                setBusy(true);
                void api<{ places?: Place[] }>("places", { query: placeQuery })
                  .then((result) => {
                    setPlaces(result.places ?? []);
                    if (!result.places?.length)
                      setNotice("No places found. Try another search.");
                  })
                  .catch((error) => setNotice((error as Error).message))
                  .finally(() => setBusy(false));
              }}
            >
              <input
                className={ui.input}
                aria-label="Search Google Maps"
                value={placeQuery}
                maxLength={200}
                onChange={(e) => setPlaceQuery(e.target.value)}
                required
              />
              <button
                className={cn(
                  ui.smallDarkButton,
                  "max-[760px]:px-[15px] max-[760px]:py-3",
                )}
                disabled={busy}
              >
                Search
              </button>
            </form>
            <div className="my-[25px] grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
              {places.map((p) => (
                <article
                  className="border-frame bg-cream shadow-field rounded-[5px] border p-[13px]"
                  key={p.id}
                >
                  <h3 className="font-display mb-[7px] text-[18px]/[normal]">
                    {p.displayName?.text}
                  </h3>
                  <p className="text-[11px] text-[#929984]">
                    {p.formattedAddress}
                  </p>
                  {safePlaceUrl(p.googleMapsUri) && (
                    <a
                      className="mt-[13px] block text-[10px] underline"
                      href={p.googleMapsUri}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View on Google Maps ↗
                    </a>
                  )}
                  {p.attributions?.map((a, i) => (
                    <small className="block" key={i}>
                      {a.provider}
                    </small>
                  ))}
                </article>
              ))}
            </div>
            <h3 className={ui.dialogSubtitle}>
              Explore the sample venue areas
            </h3>
            <div className="my-[25px] grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
              {rentals
                .filter((r) => r.category === "Venues")
                .map((r) => (
                  <article
                    className="border-frame bg-cream shadow-field rounded-[5px] border p-[13px]"
                    key={r.id}
                  >
                    <h3 className="font-display mb-[7px] text-[18px]/[normal]">
                      {r.name}
                    </h3>
                    <p className="text-[11px] text-[#929984]">
                      {r.area}, {r.city}
                    </p>
                    <a
                      className="mt-[13px] block text-[10px] underline"
                      href={mapsLink(r)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View area on Google Maps ↗
                    </a>
                  </article>
                ))}
            </div>
            <small className="text-[9px] text-[#8b957f]">
              Place search powered by Google Maps. Sample rental coordinates
              indicate general areas.
            </small>
          </>
        )}
      </dialog>
    </main>
  );
}
