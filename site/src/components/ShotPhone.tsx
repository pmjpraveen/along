// A real app screenshot inside an iPhone 15 Pro mockup. /iphone.webp is the device with its screen cut out, so it sits on top;
// the percentages are where that cut-out is.
export const ShotPhone = ({ src, alt, size = "w-[88%] max-w-[340px]" }: { src: string; alt: string; size?: string }) => (
  <div className={`relative h-max shrink-0 ${size} [aspect-ratio:1293/2656]`}>
    {/* a box shadow, not a filter on the picture, so scrolling stays smooth */}
    <div aria-hidden className="absolute inset-x-[2%] inset-y-[1%] rounded-[16%/7.8%] shadow-[0_24px_50px_-8px_rgba(0,0,0,0.3)]" />
    <img src={src} alt={alt} draggable={false} className="absolute left-[4.49%] top-[1.92%] h-[96.2%] w-[91.18%] rounded-[13.5%/6.2%] object-cover object-top" />
    <img src="/iphone.webp" alt="" draggable={false} className="relative size-full" />
  </div>
);
