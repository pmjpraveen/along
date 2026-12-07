import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { EASE, gsap, reduced } from "./gsap";
import { Faq } from "./components/Faq";
import { FooterLogo } from "./components/FooterLogo";
import { Logo } from "./components/Logo";
import { GuestMock, MemoryMock } from "./components/Mocks";
import { ShotPhone } from "./components/ShotPhone";

const APP_STORE = "https://apps.apple.com/app/id6817977368";
const PLAY_STORE = "https://play.google.com/store/apps/details?id=xyz.getalong.app";

// Fades and lifts its content in once, as it scrolls into view: the browser watches for it and CSS does the moving.
// With Reduce Motion on it just shows.
const Reveal = ({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    el.style.transitionDelay = `${delay}s`;
    el.classList.add("reveal");
    const io = new IntersectionObserver(([e]) => {
      // also show what was jumped past, so nothing is left blank above the reader
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
      el.classList.add("in");
      io.disconnect();
    }, { rootMargin: "0px 0px -6% 0px" });
    io.observe(el);
    return () => { io.disconnect(); el.classList.remove("reveal", "in"); };
  }, [delay]);
  return <div ref={ref} className={className}>{children}</div>;
};

const Arrow = () => <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 17 17 7M9 7h8v8" /></svg>;

// Store logos for the glossy buttons.
const Apple = () => <svg viewBox="0 0 24 24" className="size-5 -translate-y-px" fill="currentColor" aria-hidden><path d="M16.37 12.62c.03 3 2.63 4 2.66 4.01-.02.07-.42 1.43-1.37 2.83-.83 1.21-1.69 2.42-3.05 2.44-1.33.03-1.76-.79-3.29-.79-1.52 0-2 .77-3.26.82-1.31.05-2.31-1.31-3.15-2.52-1.71-2.47-3.02-6.98-1.26-10.03.87-1.52 2.43-2.48 4.12-2.5 1.29-.03 2.5.86 3.29.86.79 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.27-2.14 3.81M13.87 5.2c.7-.84 1.17-2.02 1.04-3.2-1 .04-2.22.67-2.94 1.51-.65.75-1.21 1.95-1.06 3.09 1.12.09 2.26-.57 2.96-1.4" /></svg>;
const Play = () => <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden><path fill="#00d2ff" d="M3.6 2.3c-.3.3-.4.7-.4 1.2v17c0 .5.1.9.4 1.2L13 12z" /><path fill="#ffce00" d="m16.4 15.4-3.4-3.4 3.4-3.4 4.1 2.3c1.1.6 1.1 1.6 0 2.2z" /><path fill="#ff3a44" d="M16.4 15.4 13 12l-9.4 9.7c.4.4 1 .4 1.7 0z" /><path fill="#00f076" d="M16.4 8.6 5.3 2.3C4.6 1.9 4 1.9 3.6 2.3L13 12z" /></svg>;

const StoreButtons = ({ className = "justify-center" }: { className?: string }) => {
  const base = "btn-ink inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium transition duration-150 ease-out active:scale-[0.97] sm:min-h-13 sm:gap-2.5 sm:px-6 sm:text-[15px]";
  return (
    <div className={`flex flex-wrap items-center gap-3 sm:gap-4 ${className}`}>
      <a href={APP_STORE} aria-label="Download on the App Store" className={base}><Apple /><span className="sm:hidden">App Store</span><span className="hidden sm:inline">Download on the App Store</span></a>
      <a href={PLAY_STORE} aria-label="Get it on Google Play" className={base}><Play /><span className="sm:hidden">Google Play</span><span className="hidden sm:inline">Get it on Google Play</span></a>
    </div>
  );
};

// The official store badges, used on the download block and in the footer.
const Badges = ({ className = "" }: { className?: string }) => (
  <div className={`flex flex-wrap items-center gap-3 ${className}`}>
    <a href={APP_STORE} className="inline-block py-1 transition duration-150 ease-out hover:opacity-80 active:scale-[0.97]"><img src="/badge-appstore.svg" alt="Download on the App Store" width={135} height={40} className="h-11 w-auto" /></a>
    <a href={PLAY_STORE} className="inline-block py-1 transition duration-150 ease-out hover:opacity-80 active:scale-[0.97]"><img src="/badge-googleplay.svg" alt="Get it on Google Play" width={135} height={40} className="h-11 w-auto" /></a>
  </div>
);

// The small label above a section heading.
const Tag = ({ children }: { children: ReactNode }) => <span className="inline-block rounded-full bg-white px-4 py-2 text-[13px] font-medium text-ink shadow-[0_2px_12px_rgba(0,0,0,0.07)] ring-1 ring-black/5">{children}</span>;

const H2 = "text-[clamp(2.4rem,5.6vw,4.5rem)] leading-[1.06] tracking-[-0.045em]";
const Thin = ({ children }: { children: ReactNode }) => <em className="font-extralight">{children}</em>;
const Bold = ({ children }: { children: ReactNode }) => <strong className="font-semibold">{children}</strong>;

/* The dark floating pill at the top: logo, a white call to action with a coloured arrow, and a menu that drops down. */
function Nav() {
  const [open, setOpen] = useState(false);
  const link = "rounded-xl px-4 py-3 text-lg font-medium text-ink transition-colors duration-150 hover:bg-black/5";
  const panel = useRef<HTMLDivElement>(null), top = useRef<HTMLSpanElement>(null), bottom = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const duration = first.current || reduced() ? 0 : 0.3;
    first.current = false;
    gsap.to(panel.current, { height: open ? "auto" : 0, duration, ease: EASE, overwrite: true });
    gsap.to(top.current, { rotate: open ? 45 : 0, y: open ? 4 : 0, duration, overwrite: true });
    gsap.to(bottom.current, { rotate: open ? -45 : 0, y: open ? -4 : 0, duration, overwrite: true });
  }, [open]);
  const pill = "glass rounded-[1.75rem] bg-white text-ink shadow-[0_10px_30px_-14px_rgba(0,0,0,0.3)] ring-1 ring-black/5";
  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-5">
      <div className="mx-auto flex max-w-3xl items-start justify-center gap-2">
        <div className={`${pill} min-w-0 flex-1 overflow-hidden`}>
          <div className="flex h-14 items-center justify-between gap-3 pl-5 pr-2">
            <a href="/" aria-label="along" className="inline-flex min-h-11 items-center"><Logo className="h-7 w-auto text-ink" /></a>
            <nav className="hidden items-center text-sm text-body md:flex">
              <a href="#features" className="rounded-lg px-3 py-3 transition-colors duration-150 hover:text-ink">Features</a>
              <a href="#how" className="rounded-lg px-3 py-3 transition-colors duration-150 hover:text-ink">How it works</a>
              <a href="#faq" className="rounded-lg px-3 py-3 transition-colors duration-150 hover:text-ink">FAQ</a>
            </nav>
            <button onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open} className="grid size-11 place-items-center transition-transform duration-150 ease-out active:scale-90 md:hidden">
              <span className="block w-5 space-y-1.5"><span ref={top} className="block h-0.5 bg-ink" /><span ref={bottom} className="block h-0.5 bg-ink" /></span>
            </button>
          </div>
          <div ref={panel} inert={!open} className="overflow-hidden md:hidden" style={{ height: 0 }}>
            <div className="flex flex-col px-3 pb-4">
              <a onClick={() => setOpen(false)} href="#features" className={link}>Features</a>
              <a onClick={() => setOpen(false)} href="#how" className={link}>How it works</a>
              <a onClick={() => setOpen(false)} href="#faq" className={link}>FAQ</a>
            </div>
          </div>
        </div>
        <div className={`${pill} shrink-0 p-2`}>
          <a href="#get" className="btn-ink flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium transition duration-150 ease-out active:scale-[0.97]">Get app <Arrow /></a>
        </div>
      </div>
    </header>
  );
}

// The photo wall: six columns stepped like a wave, with a gap in the middle for the headline. [file, crop]
const columns: { offset: string; tiles: [string, string][] }[] = [
  { offset: "md:mt-16", tiles: [["kerala", "50% 50%"], ["bali", "20% 80%"]] },
  { offset: "md:mt-8", tiles: [["santorini", "50% 50%"], ["himalaya", "80% 50%"]] },
  { offset: "md:mt-0", tiles: [["goa", "50% 50%"]] },
  { offset: "md:mt-0", tiles: [["maldives", "50% 50%"]] },
  { offset: "md:mt-8", tiles: [["himalaya", "30% 50%"], ["goa", "85% 60%"]] },
  { offset: "md:mt-16", tiles: [["bali", "60% 30%"], ["santorini", "50% 90%"]] },
];

const features = [
  { tag: "Plan", title: "One plan for everyone", text: "Day by day, with maps. Changes show up for all.", shot: "/shots/plan.jpg", alt: "A day of the trip plan with a map" },
  { tag: "Costs", title: "Split it exactly", text: "Equally, by amount, percent or shares.", shot: "/shots/add-expense.jpg", alt: "Add expense" },
  { tag: "Settle up", title: "See who owes whom", text: "“You owe Ben ₹4,500.” In the fewest payments.", shot: "/shots/balances.jpg", alt: "Balances" },
  { tag: "Friends", title: "Bring anyone", text: "Add them by name. No app needed to start.", mock: <GuestMock /> },
  { tag: "Memories", title: "Keep the memories", text: "Photos and notes the whole group can see.", mock: <MemoryMock /> },
  { tag: "Stamps", title: "Collect travel stamps", text: "Finish a trip, earn your stamps.", shot: "/shots/stamps.jpg", alt: "Travel stamps" },
];

const steps = [
  { n: "01", title: "Start a trip", text: "Pick a place and dates.", shot: "/shots/home.jpg", alt: "The along home screen with a trip tile" },
  { n: "02", title: "Bring your people", text: "Share a link or add names.", shot: "/shots/plan.jpg", alt: "A trip with its people and plan" },
  { n: "03", title: "Plan, spend, settle", text: "along keeps count for you.", shot: "/shots/balances.jpg", alt: "Balances in plain words" },
];

const notes = [
  { bg: "var(--color-card-0)", t: "Works offline", d: "Syncs when you’re back online." },
  { bg: "var(--color-card-1)", t: "Any currency", d: "Never converted, never off." },
  { bg: "var(--color-card-3)", t: "Free to start", d: "No adverts. Your data is never sold." },
];

type Feature = (typeof features)[number];

// One feature card of the grid: tag, title, text and chips, then a picture that sits on the bottom edge.
const Card = ({ f, className = "", h, wide = false }: { f: Feature; className?: string; h?: string; wide?: boolean }) => {
  const coral = f.tag === "Settle up";
  return (
    <Reveal className={className}>
      <div className={`flex h-full flex-col overflow-hidden rounded-3xl ${coral ? "bg-card-0" : "bg-white ring-1 ring-black/5"} ${wide ? "md:flex-row md:items-center" : ""}`}>
        <div className={`p-6 sm:p-7 ${wide ? "md:flex-1 md:p-12" : ""}`}>
          <span className={`text-[13px] font-medium ${coral ? "text-ink/70" : "text-body"}`}>{f.tag}</span>
          <h3 className="mt-2 text-2xl font-medium tracking-tight">{f.title}</h3>
          <p className={`mt-2 leading-relaxed ${coral ? "text-ink/75" : "text-body"}`}>{f.text}</p>
        </div>
        <div className={`flex items-end justify-center px-5 ${wide ? "md:flex-1 md:py-6" : "flex-1"}`}>
          {f.shot
            ? <Peek src={f.shot} alt={f.alt ?? ""} h={h} />
            : <div className={`flex w-full justify-center rounded-2xl bg-soft p-4 ${wide ? "" : "self-stretch rounded-b-none"}`}>{f.mock}</div>}
        </div>
      </div>
    </Reveal>
  );
};

// A screenshot phone cut off by the bottom of its box.
const Peek = ({ src, alt, h = "h-96" }: { src: string; alt: string; h?: string }) => (
  <div className={`flex w-full justify-center [clip-path:inset(-60px_-60px_0)] ${h}`}><ShotPhone src={src} alt={alt} /></div>
);

// A dark card over the hero phone. It rises into place once, just after the phone.
const Floating = ({ className, delay, children }: { className: string; delay: number; children: ReactNode }) => (
  <div aria-hidden style={{ animationDelay: `${delay}s` }} className={`enter absolute z-10 rounded-3xl bg-ink p-4 text-left text-white shadow-[0_24px_40px_-18px_rgba(0,0,0,0.6)] ${className}`}>{children}</div>
);

// The hero's moving meadow. The clip runs forward then back, so it loops without a jump. It pauses when scrolled away,
// and with Reduce Motion only the still shows. The pale wash keeps the type readable over the mountain.
const Backdrop = () => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || reduced()) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <div aria-hidden className="absolute inset-0 -z-10 bg-[#d6dcdc]">
      <video ref={ref} src="/hero.mp4" poster="/hero.jpg" muted loop playsInline preload="auto" className="size-full object-cover object-[30%_100%] lg:object-bottom" />
      <div className="absolute inset-0 hidden bg-gradient-to-r from-white/75 via-white/40 to-transparent lg:block" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-page to-transparent" />
    </div>
  );
};

const Person = ({ initial, name, line, right }: { initial: string; name: string; line: string; right?: string }) => (
  <div className="flex items-center gap-3">
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card-0 text-sm font-medium text-ink">{initial}</span>
    <span className="min-w-0 flex-1"><span className="block whitespace-nowrap text-sm font-medium">{name}</span><span className="block whitespace-nowrap text-xs text-white/60">{line}</span></span>
    {right && <span className="text-sm font-medium tabular-nums">{right}</span>}
  </div>
);

const faqs = [
  { q: "Is along free?", a: "Yes, it’s free to start. Sign in with Google, create a trip and bring your group. There are no adverts, and your data is never sold." },
  { q: "Do my friends need the app?", a: "No. You can add a friend by name and include them in the plan and the splits right away. When they’re ready, send them a personal invite and they take over their own spot." },
  { q: "Does along move money?", a: "No. along keeps the record: who paid, who owes whom, and the fewest payments to square up. You pay each other however you like, then mark it paid." },
  { q: "Who can see my trip?", a: "Only the people on it. Anyone with an invite link sees just the trip’s name, place, dates and head-count until they join." },
  { q: "Which phones does it run on?", a: "iPhone and Android, with the same features on both." },
];

export function App() {
  return (
    <>
      <Nav />

      <main>
        <section className="relative isolate overflow-hidden px-5 pt-24 sm:pt-32 lg:flex lg:min-h-[max(640px,100svh)] lg:items-center lg:py-0 lg:pt-20">
          <Backdrop />
          <div className="mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-6">
            <div className="enter text-center lg:text-left">
              <p className="mb-5 hidden sm:block"><Tag>The group trip planner and expense splitter</Tag></p>
              <h1 className="text-[clamp(2.5rem,7vw,4.2rem)] leading-[1.05] tracking-[-0.045em] lg:text-[clamp(3.2rem,min(5.6vw,10svh),5.2rem)]">
                <Bold>Plan the trip.</Bold><br /><Thin>Split the costs</Thin><br /><Bold>together.</Bold>
              </h1>
              <p className="mx-auto mt-4 max-w-sm text-base leading-relaxed sm:mt-6 sm:text-lg lg:mx-0">One free app for your group’s plans, costs and memories.</p>
              <StoreButtons className="mt-6 justify-center sm:mt-8 lg:justify-start" />
            </div>
            {/* on a desktop the phone is sized by the height of the window, so all of it shows */}
            <div className="enter relative mx-auto mt-8 flex h-[480px] w-full max-w-md justify-center [animation-delay:0.12s] [clip-path:inset(-80px_-80px_0)] sm:h-[600px] lg:mt-0 lg:h-auto lg:[clip-path:none]">
              <ShotPhone src="/shots/home.jpg" alt="The along home screen with a trip tile" size="w-[min(76vw,300px)] sm:w-[340px] lg:w-[calc(min(780px,max(640px,100svh)-8rem)*0.487)]" />
              <Floating delay={0.35} className="left-0 top-[64%] w-60 lg:-left-20 lg:top-[60%] lg:w-64">
                <Person initial="B" name="You owe Ben" line="Goa beach weekend" right="₹4,500" />
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full w-3/5 rounded-full bg-card-0" /></div>
                <span className="mt-2 block text-xs text-white/60">One payment and you’re even</span>
              </Floating>
              <Floating delay={0.5} className="right-0 top-[82%] w-60 space-y-3 lg:-right-16 lg:top-[76%] lg:w-64">
                <Person initial="A" name="Asha" line="Added Sunset at Baga Beach" />
                <Person initial="M" name="Meera" line="Shared a photo" />
              </Floating>
            </div>
          </div>
        </section>

        <section className="overflow-hidden bg-page py-[11vh] text-center">
          <div className="grid grid-cols-3 items-start gap-3 px-3 md:grid-cols-6">
            {columns.map((c, i) => (
              <Reveal key={i} delay={i * 0.05} className={`${c.offset} ${i % 2 ? "mt-8" : ""}`}>
                <div className="mb-2 h-10 rounded-t-2xl bg-gradient-to-b from-transparent to-[#e9e9e9]" aria-hidden />
                <div className="flex flex-col gap-3">
                  {c.tiles.map(([f, crop], j) => <img key={f + crop} src={`/footer/${f}.jpg`} alt="" loading="lazy" style={{ objectPosition: crop }} className={`aspect-[4/5] w-full rounded-2xl object-cover ${j ? "hidden md:block" : ""}`} />)}
                </div>
              </Reveal>
            ))}
          </div>
          {/* from tablet up the headline rises into the gap under the two middle columns */}
          <Reveal className="relative mt-14 px-5 md:-mt-[10vw] md:mx-auto md:max-w-[34vw] md:px-0">
            <h2 className="text-[clamp(2rem,3.2vw,3rem)] font-medium leading-[1.1] tracking-[-0.04em]">A group of friends. <span className="text-body">One plan,</span> everyone even.</h2>
            <a href="#get" className="mt-6 btn-ink inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-medium transition duration-150 ease-out active:scale-[0.97]">Get the app <Arrow /></a>
          </Reveal>
        </section>

        <section id="how" className="scroll-mt-24 bg-page px-5 pb-[12vh] text-center">
          <Reveal>
            <Tag>How it works</Tag>
            <h2 className={`mx-auto mt-6 max-w-3xl ${H2}`}><Thin>From “we should go”</Thin><br /><Bold>to “we’re even.”</Bold></h2>
          </Reveal>
          <div className="mx-auto mt-20 grid max-w-6xl gap-x-4 gap-y-14 md:grid-cols-3">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.08}>
                <div className="relative h-full rounded-3xl bg-white px-6 pb-8 pt-14 ring-1 ring-black/5">
                  <span className="absolute left-1/2 top-0 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-xl font-medium shadow-[0_4px_16px_rgba(0,0,0,0.07)] ring-8 ring-page">{s.n}</span>
                  <div className="mx-auto flex size-72 justify-center overflow-hidden rounded-full bg-soft pt-6"><ShotPhone src={s.shot} alt={s.alt} size="w-52" /></div>
                  <h3 className="mt-7 text-xl font-medium tracking-tight">{s.title}</h3>
                  <p className="mx-auto mt-2 max-w-xs leading-relaxed text-body">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="features" className="scroll-mt-24 bg-page px-5 pb-[12vh]">
          <Reveal className="text-center">
            <Tag>Features</Tag>
            <h2 className={`mx-auto mt-6 max-w-3xl ${H2}`}><Thin>Everything for the trip,</Thin><br /><Bold>nothing in the way</Bold></h2>
          </Reveal>
          <div className="mx-auto mt-14 grid max-w-6xl gap-4 md:grid-cols-3">
            <Card f={features[0]} />
            <Card f={features[1]} className="md:row-span-2" h="h-96 md:h-auto md:self-center md:pb-8 md:[clip-path:none]" />
            <Card f={features[3]} />
            <Card f={features[2]} h="h-80" />
            <Card f={features[5]} />
            <Card f={features[4]} className="md:col-span-3" wide />
          </div>
        </section>

        <section aria-label="Good things" className="bg-page px-5 pb-[8vh]">
          <ul className="mx-auto grid max-w-6xl gap-4 md:grid-cols-3">
            {notes.map((n) => (
              <li key={n.t} className="flex items-center gap-4 rounded-3xl bg-white p-6 ring-1 ring-black/5">
                <span aria-hidden className="size-10 shrink-0 rounded-full" style={{ background: n.bg }} />
                <span><span className="block font-medium">{n.t}</span><span className="block text-sm text-body">{n.d}</span></span>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-5 py-[12vh]">
          <Reveal className="text-center">
            <Tag>FAQ</Tag>
            <h2 className={`mt-6 ${H2}`}><Thin>Good to</Thin> <Bold>know</Bold></h2>
          </Reveal>
          <Reveal className="mt-12"><Faq items={faqs} /></Reveal>
          <div className="mt-8 text-center"><a href="mailto:alongtravel.app@gmail.com" className="btn-ink inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-medium transition duration-150 ease-out active:scale-[0.97]">Ask us anything <Arrow /></a></div>
        </section>

        <section id="get" className="scroll-mt-24 overflow-hidden bg-[#cf3f5a] px-5 pt-[11vh] text-center text-white">
          <Reveal>
            <h2 className={`mx-auto max-w-3xl ${H2}`}><Thin>Your people.</Thin> <Thin>Your places.</Thin><br /><Bold>along.</Bold></h2>
            <p className="mx-auto mt-5 max-w-md">Free on iPhone and Android.</p>
            <Badges className="mt-8 justify-center" />
          </Reveal>
          <div className="relative mx-auto mt-14 flex h-[500px] max-w-4xl items-start justify-center sm:h-[640px]">
            <div className="absolute left-2 top-16 hidden -rotate-[10deg] sm:block"><ShotPhone src="/shots/plan.jpg" alt="" size="w-[320px]" /></div>
            <div className="absolute right-2 top-16 hidden rotate-[10deg] sm:block"><ShotPhone src="/shots/expenses.jpg" alt="" size="w-[320px]" /></div>
            <div className="relative"><ShotPhone src="/shots/home.jpg" alt="The along home screen" size="w-[80vw] max-w-[310px] sm:max-w-[380px]" /></div>
          </div>
        </section>
      </main>

      <footer className="bg-page text-sm text-body">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-5 pt-16 md:grid-cols-[1.3fr_0.8fr_1fr_0.9fr_auto]">
          <div className="col-span-2 md:col-span-1">
            <Logo className="h-8 w-auto text-ink" />
            <p className="mt-4 max-w-xs">Plan the days, split the costs, keep the memories.</p>
          </div>
          {[
            ["Product", [["#features", "Features"], ["#how", "How it works"], ["#faq", "FAQ"]]],
            ["Guides", [["/split-trip-expenses", "Split trip expenses"], ["/group-trip-planner", "Group trip planner"], ["/trip-expense-tracker", "Trip expense tracker"], ["/along-vs-wanderlog", "along vs Wanderlog"], ["/along-vs-oneplan", "along vs OnePlan"]]],
            ["Legal and help", [["/privacy", "Privacy policy"], ["/terms", "Terms of use"], ["/delete-account", "Delete account"], ["mailto:alongtravel.app@gmail.com", "Contact us"]]],
          ].map(([head, links]) => (
            <nav key={head as string} aria-label={head as string}>
              <span className="block pb-2 font-medium text-ink">{head as string}</span>
              {(links as string[][]).map(([h, l]) => <a key={h} href={h} className="block py-3 transition-colors duration-150 hover:text-ink lg:py-1.5">{l}</a>)}
            </nav>
          ))}
          <div>
            <span className="block pb-2 font-medium text-ink">Download</span>
            <Badges className="md:flex-col md:items-start" />
          </div>
        </div>
        <div className="pt-12"><FooterLogo /></div>
        <div className="mx-auto max-w-6xl px-5 py-8">© {new Date().getFullYear()} Along · Hubballi, Karnataka, India</div>
      </footer>
    </>
  );
}
