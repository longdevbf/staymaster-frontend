import { getImageUrl } from "@/lib/image-utils";

/**
 * Ảnh đại diện có chữ cái đầu nằm phía sau: ảnh hỏng (link hết hạn, file đã xoá)
 * thì ẩn ảnh đi và hiện chữ cái, không hiện biểu tượng ảnh vỡ.
 */
export function UserAvatar({
  name,
  src,
  className = "h-9 w-9 rounded-full text-sm",
}: {
  name?: string | null;
  src?: string | null;
  className?: string;
}) {
  const url = getImageUrl(src);
  const initial = (name ?? "").trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-primary/20 bg-primary/10 font-bold text-primary ${className}`}
    >
      {initial}
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          src={url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={e => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
}
