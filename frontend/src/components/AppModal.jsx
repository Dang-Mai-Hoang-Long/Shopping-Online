import { useEffect } from "react";

const AppModal = ({
  open,
  title,
  onClose,
  children,
  actions = null,
  width = 760
}) => {
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const maxWidth = typeof width === "number" ? `${width}px` : width;

  return (
    <div className="app-modal-backdrop" onClick={onClose} role="presentation">
      <section
        className="app-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        style={{ maxWidth: maxWidth || "760px" }}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="app-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ghost-btn app-modal-close" onClick={onClose} aria-label="Dong popup">
            x
          </button>
        </header>

        <div className="app-modal-body">{children}</div>

        {actions ? <footer className="app-modal-actions">{actions}</footer> : null}
      </section>
    </div>
  );
};

export default AppModal;
