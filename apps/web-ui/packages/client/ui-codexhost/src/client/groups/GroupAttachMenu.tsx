/** Group Chat composer `+` menu for image and file attachment picking. */
import { useMemo } from "react";
import { Image01Icon } from "@hugeicons/core-free-icons";
import type { TranslateNS } from "@deepseek-ai/dsh-client-ui-slots";
import {
  IconPaperclipOutlineRegular,
  IconPlusOutlineMedium,
  Menu,
  Tooltip,
  UiIcon,
  type MenuEntry,
} from "@deepseek-ai/dsh-client-ui-primitives";
import css from "./GroupChatPage.module.css";

export interface GroupAttachMenuProps {
  readonly open: boolean;
  readonly disabled: boolean;
  readonly t: TranslateNS;
  readonly onToggle: () => void;
  readonly onClose: () => void;
  readonly onSelectImage: () => void;
  readonly onSelectFile: () => void;
}

export function GroupAttachMenu({
  open,
  disabled,
  t,
  onToggle,
  onClose,
  onSelectImage,
  onSelectFile,
}: GroupAttachMenuProps) {
  const items: MenuEntry[] = useMemo(
    () => [
      {
        id: "image",
        label: t("composer.attachImage"),
        icon: <UiIcon icon={Image01Icon} size={14} aria-hidden="true" />,
      },
      {
        id: "file",
        label: t("composer.attach"),
        icon: <IconPaperclipOutlineRegular size={14} aria-hidden="true" />,
      },
    ],
    [t],
  );

  const handleSelect = (id: string): void => {
    onClose();
    if (id === "image") {
      onSelectImage();
      return;
    }
    if (id === "file") {
      onSelectFile();
    }
  };

  return (
    <Menu
      open={open}
      onClose={onClose}
      align="start"
      side="top"
      dense
      portal
      className={css.attachMenuAnchor}
      items={items}
      onSelect={handleSelect}
      anchor={
        <Tooltip portal label={t("composer.attachMenu")} side="top" delayMs={500} disabled={open}>
          <button
            type="button"
            className={css.attachBtn}
            aria-label={t("composer.attachMenu")}
            aria-haspopup="menu"
            aria-expanded={open}
            data-group-attach-trigger=""
            disabled={disabled}
            onClick={onToggle}
          >
            <IconPlusOutlineMedium size={14} />
          </button>
        </Tooltip>
      }
    />
  );
}
