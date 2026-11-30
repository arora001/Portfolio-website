type Props = {
  items: string[];
  separator?: React.ReactNode;
  duration?: number;
  reverse?: boolean;
  className?: string;
  itemClassName?: string;
};

/** Infinite horizontal ticker. The list is rendered twice and shifted by -50%. */
export default function Marquee({
  items,
  separator = "✺",
  duration = 30,
  reverse = false,
  className = "",
  itemClassName = "",
}: Props) {
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <span key={i} className={`flex items-center whitespace-nowrap ${itemClassName}`}>
          {item}
          <span className="mx-[0.6em] inline-block">{separator}</span>
        </span>
      ))}
    </div>
  );

  return (
    <div className={`flex overflow-hidden ${className}`}>
      <div
        className="animate-marquee flex w-max"
        style={
          {
            "--marquee-duration": `${duration}s`,
            animationDirection: reverse ? "reverse" : "normal",
          } as React.CSSProperties
        }
      >
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
