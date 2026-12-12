import { isImageValue } from '../utils/image';

interface AvatarBadgeProps {
  avatar: string;
  name: string;
  size?: number;
  radius?: number;
  background?: string;
}

export function AvatarBadge({
  avatar,
  name,
  size = 22,
  radius = 999,
  background = 'transparent',
}: AvatarBadgeProps) {
  if (isImageValue(avatar)) {
    return (
      <img
        src={avatar}
        alt={name}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          objectFit: 'cover',
          display: 'block',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.round(size * 0.62),
        lineHeight: 1,
        flexShrink: 0,
      }}
    >
      {avatar}
    </span>
  );
}
