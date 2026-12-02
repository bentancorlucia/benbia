"use client";

import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { Sticker, type StickerProps } from "@/components/sticker";
import { site } from "@/lib/site";
import { stickers } from "@/lib/stickers";

/** Lo único que cambia del titular: qué construimos, siempre en naranja.
    El resto de la frase queda fijo. */
const necesidades = ["el software", "la web", "la app", "la automatización"];

// useLayoutEffect avisa en SSR: en el server no hay nada que medir.
const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const expo = [0.16, 1, 0.3, 1] as const;

/* `lines` arma la estampita de dos pisos; `scale` la agranda sobre el
   tamaño base para que no todas pesen igual. `depth` es cuánto se corre con
   el mouse: las más "cercanas" se mueven más y arman la sensación de capas. */
type HeroSticker = Pick<StickerProps, "tone" | "lines"> & {
  text: string;
  tilt: number;
  scale: number;
  depth: number;
  className: string;
};

const heroStickers: HeroSticker[] = [
  {
    ...stickers.medida,
    tone: "berry",
    tilt: -7,
    scale: 1.12,
    depth: 26,
    className: "left-[7%] top-[19%] xl:left-[12%]",
  },
  {
    ...stickers.shipItFast,
    tone: "klein",
    tilt: 6,
    scale: 1,
    depth: -18,
    className: "right-[6%] top-[14%] xl:right-[11%]",
  },
  {
    ...stickers.dashboards,
    tone: "mustard",
    tilt: -4,
    scale: 1.22,
    depth: 38,
    className: "left-[2%] top-[45%] xl:left-[6%]",
  },
  {
    ...stickers.goodDesign,
    tone: "berry",
    tilt: 5,
    scale: 1.05,
    depth: -32,
    className: "right-[1%] top-[50%] xl:right-[5%]",
  },
  {
    ...stickers.ia,
    tone: "pumpkin",
    tilt: -5,
    scale: 1.15,
    depth: 20,
    className: "left-[18%] bottom-[10%] xl:left-[23%]",
  },
  {
    ...stickers.pixelPerfect,
    tone: "mustard",
    tilt: 4,
    scale: 1.08,
    depth: -24,
    className: "right-[15%] bottom-[11%] xl:right-[20%]",
  },
];

const rise = {
  hidden: { opacity: 0, y: 26 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.85, ease: expo, delay: 0.15 + i * 0.09 },
  }),
};

/* ------------------------------------------------------------------ */

export function Hero() {
  const [index, setIndex] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const [em, setEm] = useState(0);
  const [top, setTop] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion() ?? false;

  /* Mouse: posición absoluta dentro de la sección (para el spotlight) y
     normalizada a -1..1 desde el centro (para el parallax). */
  const px = useMotionValue(-999);
  const py = useMotionValue(-999);
  const nx = useMotionValue(0);
  const ny = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 140, damping: 22, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 140, damping: 22, mass: 0.6 });
  const snx = useSpring(nx, { stiffness: 50, damping: 18 });
  const sny = useSpring(ny, { stiffness: 50, damping: 18 });

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (reduced || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    px.set(x);
    py.set(y);
    nx.set((x / rect.width) * 2 - 1);
    ny.set((y / rect.height) * 2 - 1);
  };

  const onPointerLeave = () => {
    nx.set(0);
    ny.set(0);
  };

  /* Al scrollear, el contenido sube y se apaga; las estampitas van más rápido
     que el titular, así la hero se despega en capas. */
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -140]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.65], [1, 0]);
  const contentScale = useTransform(scrollYProgress, [0, 1], [1, 0.94]);
  const stickersY = useTransform(scrollYProgress, [0, 1], [0, -320]);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(
      () => setIndex((i) => (i + 1) % necesidades.length),
      3000,
    );
    return () => clearInterval(id);
  }, [reduced]);

  /* Medimos cada frase en su tipografía real para poder animar el ancho:
     así el "que tu negocio" se corre suave en vez de saltar. */
  useIsoLayoutEffect(() => {
    const el = measureRef.current;
    if (!el) return;

    const measure = () => {
      const next = Array.from(el.children).map(
        (child) => child.getBoundingClientRect().width,
      );
      setWidths((prev) =>
        prev.length === next.length &&
        prev.every((w, i) => Math.abs(w - next[i]) < 0.5)
          ? prev
          : next,
      );
      setEm(parseFloat(getComputedStyle(el).fontSize) || 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // Las webfonts entran después del primer paint y cambian los anchos.
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, []);

  const frase = necesidades[index];
  const medido = widths.length === necesidades.length;

  return (
    <section
      ref={sectionRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      /* En desktop el <main> deja lugar al rail lateral; la hero se estira a
         todo el ancho para que el fondo no quede cortado en los bordes. */
      className="relative isolate flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 pt-24 pb-16 text-center sm:px-6 lg:-mx-(--rail) lg:px-[calc(var(--rail)+1.5rem)]"
    >
      <Backdrop x={sx} y={sy} reduced={reduced} />

      {/* Estampitas alrededor del título: se pegan, flotan, siguen al mouse
          y se pueden arrastrar. */}
      <motion.div
        className="pointer-events-none absolute inset-0 hidden select-none sm:block lg:inset-x-(--rail)"
        style={reduced ? undefined : { y: stickersY }}
      >
        {heroStickers.map((item, i) => (
          <FloatingSticker
            key={item.text}
            item={item}
            i={i}
            nx={snx}
            ny={sny}
            reduced={reduced}
            dragArea={sectionRef}
            onTop={top === i}
            onGrab={() => setTop(i)}
          />
        ))}
      </motion.div>

      <motion.div
        className="relative z-10 mx-auto max-w-[74rem]"
        style={
          reduced
            ? undefined
            : { y: contentY, opacity: contentOpacity, scale: contentScale }
        }
      >
        <motion.p
          custom={0}
          variants={rise}
          initial="hidden"
          animate="show"
          className="eyebrow mb-7 text-ink/45"
        >
          {site.tagline}
        </motion.p>

        <h1 className="display text-[clamp(1.9rem,5.1vw,4.1rem)]">
          {/* El espacio explícito no se ve (los dos span son block) pero evita
              que un extractor de texto plano lea "construimosel software". */}
          <span className="block">
            <Words
              text="Pensamos, diseñamos y construimos"
              from={0}
              reduced={reduced}
            />
          </span>{" "}
          <span className="relative block">
            <Mask delay={wordDelay(4)} reduced={reduced}>
              <motion.span
                className="relative inline-block align-baseline"
                initial={false}
                animate={medido ? { width: widths[index] } : undefined}
                transition={{ duration: reduced ? 0 : 0.7, ease: expo }}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={frase}
                    exit={{ opacity: 0, y: "-0.45em", filter: "blur(6px)" }}
                    transition={{ duration: reduced ? 0 : 0.4, ease: expo }}
                    className="relative inline-block transform-gpu whitespace-nowrap text-pumpkin"
                  >
                    <Letters text={frase} animated={!reduced} />
                    <Scribble
                      width={widths[necesidades.indexOf(frase)] ?? 0}
                      em={em}
                      reduced={reduced}
                    />
                  </motion.span>
                </AnimatePresence>
              </motion.span>
            </Mask>{" "}
            {/* En mobile el cierre baja de renglón: así el corte de línea no
                depende del ancho de la palabra que rota. */}
            <span className="block sm:inline">
              <Words text="que tu negocio" from={5} reduced={reduced} />
              <br className="hidden sm:inline" />{" "}
              <Words text="necesita para crecer." from={8} reduced={reduced} />
            </span>
          </span>
        </h1>

        {/* Regla invisible: mide cada frase en la tipografía real del titular.
            Vive fuera del <h1> a propósito: adentro, su texto se sumaba al del
            titular y el H1 que leían Google y los modelos terminaba en
            "...para crecer.el softwarela webla appla automatización". Usa la
            misma partición en letras que la frase visible para que el ancho
            medido coincida al píxel. */}
        <span
          ref={measureRef}
          aria-hidden
          className="display pointer-events-none absolute top-0 left-0 flex h-0 overflow-hidden text-[clamp(1.9rem,5.1vw,4.1rem)] opacity-0"
        >
          {necesidades.map((item) => (
            <span key={item} className="whitespace-nowrap">
              <Letters text={item} animated={false} />
            </span>
          ))}
        </span>

        <motion.p
          custom={6}
          variants={rise}
          initial="hidden"
          animate="show"
          className="mt-7 text-base text-ink/60 sm:text-lg"
        >
          Hecho a medida.
        </motion.p>

        <motion.div
          custom={7}
          variants={rise}
          initial="hidden"
          animate="show"
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <a
            href="#contacto"
            className="group relative inline-flex transform-gpu items-center overflow-hidden rounded-full bg-ink px-7 py-3.5 text-sm font-medium text-paper transition-[color,background-color,box-shadow] duration-300 ease-hover hover:bg-pumpkin hover:text-ink hover:shadow-[0_0.5rem_1.2rem_rgba(23,20,18,0.14)]"
          >
            {/* Brillo que cruza el botón al hover */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -translate-x-full skew-x-[-20deg] bg-linear-to-r from-transparent via-paper/45 to-transparent transition-[translate] duration-700 ease-out group-hover:translate-x-[420%]"
            />
            <span className="relative">Contanos tu idea</span>
            <span className="relative ml-2 inline-block transition-transform duration-300 ease-hover group-hover:translate-x-1">
              →
            </span>
          </a>
          <a
            href="#trabajos"
            className="inline-flex transform-gpu rounded-full border border-ink/20 bg-paper/60 px-7 py-3.5 text-sm font-medium backdrop-blur-sm transition-[border-color,background-color] duration-300 ease-hover hover:border-ink hover:bg-ink/5"
          >
            Ver trabajos
          </a>
        </motion.div>

        {/* En mobile no hay lugar alrededor del título: van debajo */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-4 text-[1rem] sm:hidden">
          {heroStickers.slice(0, 3).map((item, i) => (
            <motion.span
              key={item.text}
              className="inline-block"
              initial={
                reduced
                  ? false
                  : { opacity: 0, scale: 1.5, rotate: item.tilt * 3 }
              }
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{
                type: "spring",
                stiffness: 380,
                damping: 17,
                delay: 1 + i * 0.12,
              }}
            >
              <Sticker tone={item.tone} tilt={item.tilt}>
                {item.text}
              </Sticker>
            </motion.span>
          ))}
        </div>
      </motion.div>

      <ScrollBadge reduced={reduced} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Fondo: grilla de puntos, aurora de colores de marca que deriva lento y
   un spotlight que sigue al mouse y prende la grilla en naranja. */

function Backdrop({
  x,
  y,
  reduced,
}: {
  x: MotionValue<number>;
  y: MotionValue<number>;
  reduced: boolean;
}) {
  const spotlight = useMotionTemplate`radial-gradient(260px circle at ${x}px ${y}px, #000 0%, transparent 70%)`;
  const glowX = useTransform(x, (v) => v - 300);
  const glowY = useTransform(y, (v) => v - 300);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* Aurora: gradientes radiales (no blur) para que derivar sea barato */}
      <div className="hero-blob left-[-12%] top-[-18%] size-[58vmax] [--blob:var(--color-mustard)] [--dx:6vw] [--dy:8vh] [animation-duration:22s]" />
      <div className="hero-blob right-[-18%] top-[8%] size-[52vmax] [--blob:var(--color-pumpkin)] [--dx:-7vw] [--dy:6vh] [animation-duration:26s] opacity-70" />
      <div className="hero-blob bottom-[-34%] left-[18%] size-[50vmax] [--blob:var(--color-berry)] [--dx:5vw] [--dy:-6vh] [animation-duration:30s] opacity-[0.22]" />

      {/* Grilla de puntos, apagada hacia los bordes */}
      <div className="hero-dots absolute inset-0 text-ink/[0.13] [mask-image:radial-gradient(ellipse_70%_65%_at_50%_45%,#000_35%,transparent_100%)]" />

      {/* La misma grilla, en naranja, solo donde está el mouse */}
      {!reduced && (
        <>
          <motion.div
            className="absolute size-[600px] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--color-pumpkin)_22%,transparent)_0%,transparent_62%)]"
            style={{ x: glowX, y: glowY }}
          />
          <motion.div
            className="hero-dots absolute inset-0 text-pumpkin"
            style={{ maskImage: spotlight, WebkitMaskImage: spotlight }}
          />
        </>
      )}

      {/* Fundido al papel abajo, para que la sección siguiente empalme */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-paper" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Titular: cada palabra sube desde atrás de una máscara, en cascada. */

const wordDelay = (i: number) => 0.25 + i * 0.065;

function Mask({
  children,
  delay,
  reduced,
}: {
  children: ReactNode;
  delay: number;
  reduced: boolean;
}) {
  /* El padding vertical deja aire a tildes y descendentes (ñ, p, g) que con
     el interlineado apretado quedarían cortados por el overflow. */
  return (
    <span className="-my-[0.14em] inline-block overflow-hidden py-[0.14em] align-bottom">
      <motion.span
        className="inline-block"
        initial={reduced ? false : { y: "115%", rotate: 4 }}
        animate={{ y: "0%", rotate: 0 }}
        transition={{ duration: 1, ease: expo, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function Words({
  text,
  from,
  reduced,
}: {
  text: string;
  from: number;
  reduced: boolean;
}) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          <Mask delay={wordDelay(from + i)} reduced={reduced}>
            {word}
          </Mask>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}

/** La frase que rota entra letra por letra, con un poco de blur y giro. */
function Letters({ text, animated }: { text: string; animated: boolean }) {
  return (
    <>
      {Array.from(text).map((char, i) => {
        const glyph = char === " " ? " " : char;
        return animated ? (
          <motion.span
            key={i}
            className="inline-block"
            initial={{
              opacity: 0,
              y: "0.55em",
              rotate: 12,
              filter: "blur(8px)",
            }}
            animate={{ opacity: 1, y: "0em", rotate: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.6, ease: expo, delay: i * 0.028 }}
          >
            {glyph}
          </motion.span>
        ) : (
          <span key={i} className="inline-block">
            {glyph}
          </span>
        );
      })}
    </>
  );
}

/** Subrayado a mano alzada que se dibuja cada vez que cambia la frase.
    Se dibuja en píxeles reales, al ancho medido de cada frase: si el SVG se
    estirara (preserveAspectRatio="none" + non-scaling-stroke), el largo que
    usa la animación de pathLength no coincide con el trazo en pantalla y en
    las frases largas la línea salía cortada en segmentos. */
function Scribble({
  width,
  em,
  reduced,
}: {
  width: number;
  em: number;
  reduced: boolean;
}) {
  if (!width || !em) return null;

  const w = width * 1.04;
  const h = em * 0.22;
  const pt = (x: number, y: number) =>
    `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`;
  const d = `M${pt(0.01, 0.68)} C${pt(0.19, 0.29)} ${pt(0.37, 0.23)} ${pt(0.54, 0.4)} C${pt(
    0.67,
    0.53,
  )} ${pt(0.8, 0.57)} ${pt(0.99, 0.27)}`;

  return (
    <svg
      aria-hidden
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="pointer-events-none absolute -bottom-[0.12em] left-[-2%] overflow-visible"
    >
      <motion.path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={Math.max(2, em * 0.05)}
        strokeLinecap="round"
        initial={reduced ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 0.85 }}
        transition={{ duration: 0.8, ease: [0.65, 0, 0.35, 1], delay: 0.25 }}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Estampita flotante: entra "pegándose" con rebote, flota, se corre con el
   mouse según su profundidad y se puede arrastrar por la hero. */

function FloatingSticker({
  item,
  i,
  nx,
  ny,
  reduced,
  dragArea,
  onTop,
  onGrab,
}: {
  item: HeroSticker;
  i: number;
  nx: MotionValue<number>;
  ny: MotionValue<number>;
  reduced: boolean;
  dragArea: RefObject<HTMLElement | null>;
  onTop: boolean;
  onGrab: () => void;
}) {
  const x = useTransform(nx, (v) => v * item.depth);
  const y = useTransform(ny, (v) => v * item.depth * 0.6);
  const dx = useMotionValue(0);
  const dy = useMotionValue(0);
  const handleRef = useRef<HTMLDivElement>(null);
  const [limits, setLimits] = useState({
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  });

  /* Los límites se calculan al agarrarla, con números y no con un ref: con
     ref, framer las reacomoda solo al medir mientras los padres todavía están
     escalados por la entrada, y aparecían corridas de lugar. */
  const measureLimits = () => {
    const area = dragArea.current?.getBoundingClientRect();
    const own = handleRef.current?.getBoundingClientRect();
    if (!area || !own) return;
    const originLeft = own.left - dx.get();
    const originTop = own.top - dy.get();
    setLimits({
      left: area.left - originLeft,
      right: area.right - (originLeft + own.width),
      top: area.top - originTop,
      bottom: area.bottom - (originTop + own.height),
    });
  };

  return (
    <motion.div
      className={`absolute text-[clamp(0.95rem,1.55vw,1.6rem)] ${item.className}`}
      style={{ zIndex: onTop ? 20 : 1 }}
      initial={
        reduced ? false : { opacity: 0, scale: 1.7, rotate: item.tilt * 4 }
      }
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{
        type: "spring",
        stiffness: 320,
        damping: 16,
        mass: 0.9,
        delay: 0.75 + i * 0.11,
      }}
    >
      <motion.div style={reduced ? undefined : { x, y }}>
        <motion.div
          animate={
            reduced
              ? undefined
              : { y: [0, -8, 0], rotate: [0, item.tilt > 0 ? 1.5 : -1.5, 0] }
          }
          transition={{
            duration: 5 + i * 0.6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          /* La estampita lleva un filtro caro: la promovemos a capa propia
             para que el filtro se rasterice una vez y no en cada frame. */
          style={{ willChange: "transform" }}
        >
          {/* pointer-events vuelve acá porque el contenedor las apaga para no
              comerse el texto del título, y sin eso no hay hover ni drag. */}
          <motion.div
            ref={handleRef}
            className="pointer-events-auto cursor-grab touch-none active:cursor-grabbing"
            drag={!reduced}
            dragConstraints={limits}
            dragElastic={0.18}
            dragTransition={{ bounceStiffness: 260, bounceDamping: 18 }}
            whileDrag={{ scale: 1.12, rotate: -item.tilt }}
            onPointerDown={measureLimits}
            onDragStart={onGrab}
            style={{ x: dx, y: dy, willChange: "transform" }}
          >
            <Sticker
              tone={item.tone}
              tilt={item.tilt}
              lines={item.lines}
              style={{ fontSize: `${item.scale}em` }}
            >
              {item.text}
            </Sticker>
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Sello circular de "scroll" que gira, con la flecha quieta en el centro. */

function ScrollBadge({ reduced }: { reduced: boolean }) {
  const label = "Scroll · Scroll · Scroll · ";
  return (
    <motion.a
      href="#servicios"
      aria-label="Ir a servicios"
      initial={reduced ? false : { opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 1.6, duration: 0.8, ease: expo }}
      className="group absolute bottom-6 left-1/2 z-10 hidden size-24 -translate-x-1/2 place-items-center lg:grid"
    >
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 animate-[hero-spin_14s_linear_infinite] text-ink/45"
      >
        <defs>
          <path
            id="hero-scroll-ring"
            d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0"
          />
        </defs>
        <text className="fill-current text-[9px] font-medium uppercase">
          <textPath
            href="#hero-scroll-ring"
            textLength="236"
            lengthAdjust="spacing"
          >
            {label}
          </textPath>
        </text>
      </svg>
      <span className="grid size-10 place-items-center rounded-full bg-ink text-paper transition-[background-color,color,scale] duration-300 ease-hover group-hover:scale-110 group-hover:bg-pumpkin group-hover:text-ink">
        <motion.span
          animate={reduced ? undefined : { y: [0, 3, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="inline-block leading-none"
        >
          ↓
        </motion.span>
      </span>
    </motion.a>
  );
}
