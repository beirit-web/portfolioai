
const factIcons: Record<string, string> = {
  fullstack: "service-fullstack.svg",
  python: "python.svg",
  react: "react.svg",
  germany: "about-germany.svg",
};

export default function AboutFactIcon({ name }: { name: string }) {
  const filename = factIcons[name];
  if (!filename) return null;
  return (
    <img
      className="about-fact-icon"
      src={`/static/images/${filename}`}
      alt=""
      aria-hidden="true"
      width="64"
      height="64"
      loading="lazy"
      decoding="async"
      draggable="false"
    />
  );
}
