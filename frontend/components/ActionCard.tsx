import type { LucideIcon } from "lucide-react";

interface ActionCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  tone: "orange" | "blue" | "purple" | "green";
  onClick: () => void;
  disabled?: boolean;
}

export default function ActionCard({
  title,
  description,
  icon: Icon,
  tone,
  onClick,
  disabled = false,
}: ActionCardProps) {
  return (
    <button
      className={`action-card action-card--${tone}`}
      type="button"
      onClick={onClick}
      disabled={disabled}
    >
      <span className="action-card__icon">
        <Icon size={30} strokeWidth={2.2} />
      </span>
      <span className="action-card__copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <span className="action-card__arrow">→</span>
    </button>
  );
}
