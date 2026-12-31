import { SvgXml, type SvgProps } from "react-native-svg";

// along's own line icons: 24 grid, rounded caps and joins, one small detail each (after the reference set). Every icon in the app comes from here, via icons.ts.
const PATHS = {
  Utensils: `<path d="M5 3v4a2 2 0 0 0 4 0V3M7 3v18"/><path d="M17 21V3c-2 1.5-3 4-3 7v3h3"/>`,
  BedDouble: `<path d="M3 5v14M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v3"/><circle cx="7.5" cy="11" r="1.75"/>`,
  Car: `<path d="M5 11l1.4-4.1A2 2 0 0 1 8.3 5.5h7.4a2 2 0 0 1 1.9 1.4L19 11"/><rect x="3" y="11" width="18" height="7" rx="2"/><path d="M6.5 18v2.5M17.5 18v2.5M10 14.5h4M7 14.5h.01M17 14.5h.01"/>`,
  Compass: `<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>`,
  ShoppingBag: `<path d="M4.5 8h15l.8 11.2a1.5 1.5 0 0 1-1.5 1.8H5.2a1.5 1.5 0 0 1-1.5-1.8z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>`,
  Ticket: `<path d="M5 5h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 1 2-2z"/><path d="M14 7.5v1M14 11.5v1M14 15.5v1"/>`,
  ShoppingBasket: `<path d="M4 10h16l-1.5 9a2 2 0 0 1-2 1.7h-9a2 2 0 0 1-2-1.7z"/><path d="M8 10l3-6M16 10l-3-6M10 14v3M14 14v3"/>`,
  Fuel: `<path d="M4 20V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M3 20h12"/><rect x="7" y="6" width="4" height="4"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V9l-3-3"/>`,
  Receipt: `<path d="M5 3.5h14V21l-3.5-2-3.5 2-3.5-2L5 21z"/><path d="M9 8h6M9 12h6"/>`,
  Backpack: `<path d="M6 9a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 6V5a3 3 0 0 1 6 0v1"/><rect x="9" y="13" width="6" height="4" rx="1"/>`,
  CalendarPlus: `<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>`,
  Camera: `<path d="M5 8h2.5L9 5.5h6L16.5 8H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><circle cx="12" cy="13.500" r="3.500"/>`,
  Check: `<path d="M5 12.500l4.500 4.500L19 7.500"/>`,
  ChevronLeft: `<path d="M15 5l-7 7 7 7"/>`,
  ChevronRight: `<path d="M9 5l7 7-7 7"/>`,
  ChevronDown: `<path d="M5 9l7 7 7-7"/>`,
  ChevronUp: `<path d="M5 15l7-7 7 7"/>`,
  ArrowLeft: `<path d="M20 12H4M11 5l-7 7 7 7"/>`,
  TriangleAlert: `<path d="M12 3.500l9.500 17h-19z"/><path d="M12 10v4.500M12 17.500h.01"/>`,
  CircleAlert: `<circle cx="12" cy="12" r="9"/><path d="M12 7.500v5.500M12 16.500h.01"/>`,
  CircleCheck: `<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>`,
  CircleX: `<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>`,
  Coins: `<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12v6c0 1.700 3.100 3 7 3s7-1.300 7-3v-6"/>`,
  FileText: `<path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>`,
  Flag: `<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>`,
  Globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>`,
  History: `<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4l3 2"/>`,
  Image: `<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.500" r="1.500"/><path d="M3 17l5-5 4 4 3-3 6 5"/>`,
  ImagePlus: `<path d="M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-7"/><circle cx="8.500" cy="8.500" r="1.250"/><path d="M3 16l5-5 4 4 2-2 3 3M18 3v6M15 6h6"/>`,
  Images: `<rect x="7" y="3" width="14" height="14" rx="3"/><path d="M3 7v11a3 3 0 0 0 3 3h11M7 13.500l3.500-3.500 3 3 2-2 5 4"/>`,
  ExternalLink: `<path d="M14 4h6v6M20 4l-8 8M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>`,
  ArrowRight: `<path d="M4 12h16M14 6l6 6-6 6"/>`,
  Info: `<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500h.01"/>`,
  LogOut: `<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M10 12h10M16 8l4 4-4 4"/>`,
  MapPin: `<path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>`,
  Mic: `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>`,
  MoreHorizontal: `<circle cx="5.500" cy="12" r="1.300" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.300" fill="currentColor" stroke="none"/><circle cx="18.500" cy="12" r="1.300" fill="currentColor" stroke="none"/>`,
  Pencil: `<path d="M4 20l4-1L19.500 7.500a2.100 2.100 0 0 0-3-3L5 16z"/><path d="M14.500 6.500l3 3"/>`,
  Minus: `<path d="M5 12h14"/>`,
  Plus: `<path d="M12 5v14M5 12h14"/>`,
  X: `<path d="M6 6l12 12M18 6L6 18"/>`,
  Scale: `<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>`,
  Search: `<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>`,
  Settings: `<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>`,
  Share2: `<circle cx="17.500" cy="5.500" r="2.750"/><circle cx="6" cy="12" r="2.750"/><circle cx="17.500" cy="18.500" r="2.750"/><path d="M8.400 10.650l6.700-3.800M8.400 13.350l6.700 3.800"/>`,
  Shield: `<path d="M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6z"/><path d="M9 12l2.500 2.500L15.500 10"/>`,
  Stamp: `<circle cx="12" cy="7" r="3.500"/><path d="M9.500 10l-1 4M14.500 10l1 4M5 21h14"/><rect x="4" y="14" width="16" height="4" rx="1.500"/>`,
  Square: `<rect x="4" y="4" width="16" height="16" rx="4"/>`,
  WifiOff: `<path d="M3 9a14 14 0 0 1 4-2.600M21 9a14 14 0 0 0-8-3.900M6 12.500a9 9 0 0 1 2.500-1.800M18 12.500a9 9 0 0 0-3.500-2M9 16a4.500 4.500 0 0 1 6 0M12 19.500h.01M4 4l16 16"/>`,
  Trash2: `<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>`,
  UserPlus: `<circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 14 0M19 8v6M16 11h6"/>`,
  Users: `<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.200A6.500 6.500 0 0 1 21.500 20"/>`,
} as const;

type Props = Omit<SvgProps, "width" | "height" | "color" | "fill"> & { size?: number; color?: string; strokeWidth?: number; fill?: string };
const make = (name: keyof typeof PATHS) => ({ size = 22, color = "#0f0f0f", strokeWidth = 1.75, fill = "none", ...rest }: Props) => (
  <SvgXml {...rest} width={size} height={size} color={color}
    xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`} />
);

export const Utensils = make("Utensils"), BedDouble = make("BedDouble"), Car = make("Car"), Compass = make("Compass"), ShoppingBag = make("ShoppingBag"),
  Ticket = make("Ticket"), ShoppingBasket = make("ShoppingBasket"), Fuel = make("Fuel"), Receipt = make("Receipt");
export const Backpack = make("Backpack"), CalendarPlus = make("CalendarPlus"), Camera = make("Camera"), Check = make("Check"), ChevronLeft = make("ChevronLeft"), ChevronRight = make("ChevronRight"), ChevronDown = make("ChevronDown"), ChevronUp = make("ChevronUp"), CircleAlert = make("CircleAlert"), CircleCheck = make("CircleCheck"), CircleX = make("CircleX"), TriangleAlert = make("TriangleAlert"), ArrowLeft = make("ArrowLeft"), Coins = make("Coins"), FileText = make("FileText"), Flag = make("Flag"), Globe = make("Globe"), History = make("History"), Image = make("Image"), ImagePlus = make("ImagePlus"), Images = make("Images"), ExternalLink = make("ExternalLink"), ArrowRight = make("ArrowRight"), Info = make("Info"), LogOut = make("LogOut"), MapPin = make("MapPin"), Mic = make("Mic"), MoreHorizontal = make("MoreHorizontal"), Pencil = make("Pencil"), Minus = make("Minus"), Plus = make("Plus"), X = make("X"), Scale = make("Scale"), Search = make("Search"), Settings = make("Settings"), Share2 = make("Share2"), Shield = make("Shield"), Stamp = make("Stamp"), Square = make("Square"), WifiOff = make("WifiOff"), Trash2 = make("Trash2"), UserPlus = make("UserPlus"), Users = make("Users");
export const ImageIcon = Image;
export type GlyphProps = Props;
