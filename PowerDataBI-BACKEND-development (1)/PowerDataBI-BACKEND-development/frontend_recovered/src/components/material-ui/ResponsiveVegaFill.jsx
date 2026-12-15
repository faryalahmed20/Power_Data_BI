import { useEffect, useRef, useState, useMemo } from "react";
import { useVegaEmbed } from "react-vega";

/**
 * Makes a Vega-Lite spec fill the parent container's height.
 * - width is "container"
 * - height is measured via ResizeObserver
 */
export default function ResponsiveVegaFill({
  spec,
  data,
  className,
  padding = 0,
  ...rest
}) {
  const hostRef = useRef(null);
  const [h, setH] = useState(0);

  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height;
      setH(Math.max(0, height - padding));
    });
    if (hostRef.current) ro.observe(hostRef.current);
    return () => ro.disconnect();
  }, [padding]);

  const mergedSpec = useMemo(
    () => ({
      ...spec,
      autosize: { type: "fit", contains: "padding" },
      width: "container",
      height: h || 0,
      data,
    }),
    [spec, h, data]
  );

  useVegaEmbed({
    ref: hostRef,
    spec: mergedSpec,
    options: { actions: false, ...rest },
  });

  return <div ref={hostRef} className={className} />;
}
