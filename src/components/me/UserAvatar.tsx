/** The signed-in owner's picture, or their initial when there is none. */
export default function UserAvatar({ name, image, size, className = "" }: { name: string; image?: string | null; size: number; className?: string }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" width={size} height={size} referrerPolicy="no-referrer" className={`me-avatar ${className}`} />
  ) : (
    <span className={`me-avatar me-avatar--initial ${className}`} style={{ width: size, height: size }} aria-hidden>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
