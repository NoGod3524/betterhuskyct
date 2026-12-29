import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type PageHeaderProps = {
  icon: LucideIcon;
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
};

/** Page identity and its primary actions. Course tabs share their parent heading. */
export function PageHeader({ icon: Icon, id, title, description, children }: PageHeaderProps) {
  return (
    <header className="bh-banner bh-header">
      <div className="bh-identity">
        <span className="bh-symbol" aria-hidden><Icon size={26} strokeWidth={1.8} /></span>
        <div className="min-w-0">
          <h1 id={id} className="font-display">{title}</h1>
          {description && <div className="bh-description">{description}</div>}
        </div>
      </div>
      {children && <div className="bh-actions">{children}</div>}
    </header>
  );
}
