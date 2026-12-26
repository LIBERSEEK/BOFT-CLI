/** ProseMirror-backed Markdown editor surface for GroupComposer. */
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import clsx from "clsx";
import {
  composerMarkdownSurfaceClassName,
  MarkdownComposerEditor,
  type MarkdownEditorKeyDownContext,
  type MarkdownEditorSelection,
} from "@deepseek-ai/dsh-client-ui-conversation/composer-markdown";
import css from "./GroupComposerEditor.module.css";

export interface GroupComposerEditorHandle {
  getDom(): HTMLElement | null;
  getText(): string;
  getSelection(): MarkdownEditorSelection;
  replaceRange(
    start: number,
    end: number,
    text: string,
    options?: { readonly silent?: boolean; readonly undoable?: boolean },
  ): boolean;
  setSelection(start: number, end: number): void;
  setDraft(
    text: string,
    options?: {
      readonly silent?: boolean;
      readonly resetHistory?: boolean;
      readonly undoable?: boolean;
    },
  ): void;
  focus(placement?: "end"): void;
  flush(): void;
  isComposing(): boolean;
}

export interface GroupComposerEditorProps {
  readonly roomId: string;
  readonly value: string;
  readonly placeholder: string;
  readonly disabled: boolean;
  readonly inputRef?: RefObject<HTMLElement | null>;
  readonly onChange: (text: string, selection: MarkdownEditorSelection) => void;
  readonly onSelectionChange?: (selection: MarkdownEditorSelection) => void;
  readonly onKeyDown: (event: KeyboardEvent, context: MarkdownEditorKeyDownContext) => boolean;
  readonly onPaste: (event: ClipboardEvent) => boolean;
  readonly onClick?: (selection: MarkdownEditorSelection) => void;
  readonly onCompositionStart?: () => void;
  readonly onCompositionEnd?: (text: string, selection: MarkdownEditorSelection) => void;
  readonly onBlur?: () => void;
}

export const GroupComposerEditor = forwardRef<GroupComposerEditorHandle, GroupComposerEditorProps>(
  function GroupComposerEditor(
    {
      roomId,
      value,
      placeholder,
      disabled,
      inputRef,
      onChange,
      onSelectionChange,
      onKeyDown,
      onPaste,
      onClick,
      onCompositionStart,
      onCompositionEnd,
      onBlur,
    },
    ref,
  ): ReactNode {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<MarkdownComposerEditor | null>(null);
    const prevRoomIdRef = useRef(roomId);
    const lastSyncedValueRef = useRef(value);
    const callbacksRef = useRef({
      onChange,
      onSelectionChange,
      onKeyDown,
      onPaste,
      onClick,
      onCompositionStart,
      onCompositionEnd,
      onBlur,
    });
    callbacksRef.current = {
      onChange,
      onSelectionChange,
      onKeyDown,
      onPaste,
      onClick,
      onCompositionStart,
      onCompositionEnd,
      onBlur,
    };

    if (editorRef.current === null) {
      editorRef.current = new MarkdownComposerEditor({
        initialText: value,
        editable: !disabled,
        onChange: (nextText, selection) => {
          lastSyncedValueRef.current = nextText;
          callbacksRef.current.onChange(nextText, selection);
        },
        onSelectionChange: (selection) => {
          callbacksRef.current.onSelectionChange?.(selection);
        },
        onKeyDown: (event, context) => callbacksRef.current.onKeyDown(event, context),
        onPaste: (event) => callbacksRef.current.onPaste(event),
        onCompositionStart: () => {
          callbacksRef.current.onCompositionStart?.();
        },
        onCompositionEnd: () => {
          const editor = editorRef.current;
          if (!editor) return;
          const committed = editor.getText();
          lastSyncedValueRef.current = committed;
          callbacksRef.current.onCompositionEnd?.(committed, editor.getSelection());
        },
        onBlur: () => {
          callbacksRef.current.onBlur?.();
        },
      });
    }

    useLayoutEffect(() => {
      const el = mountRef.current;
      const editor = editorRef.current;
      if (!el || !editor) return;
      editor.mount(el);
      if (inputRef) inputRef.current = el;
      return () => {
        if (inputRef && inputRef.current === el) inputRef.current = null;
        editor.unmount();
      };
    }, [inputRef]);

    useEffect(() => {
      const editor = editorRef.current;
      return () => {
        editor?.destroy();
      };
    }, []);

    useLayoutEffect(() => {
      editorRef.current?.setEditable(!disabled);
    }, [disabled]);

    useLayoutEffect(() => {
      const editor = editorRef.current;
      if (!editor) return;
      if (prevRoomIdRef.current !== roomId) {
        prevRoomIdRef.current = roomId;
        lastSyncedValueRef.current = value;
        editor.setDraft(value, { silent: true, resetHistory: true });
        return;
      }
      if (value !== lastSyncedValueRef.current) {
        lastSyncedValueRef.current = value;
        if (value !== editor.getText()) {
          editor.setDraft(value, { silent: true });
        }
      }
    }, [roomId, value]);

    useImperativeHandle(
      ref,
      (): GroupComposerEditorHandle => ({
        getDom: () => editorRef.current?.getDom() ?? mountRef.current,
        getText: () => editorRef.current?.getText() ?? "",
        getSelection: () =>
          editorRef.current?.getSelection() ?? {
            start: 0,
            end: 0,
            inCode: false,
            inCodeBlock: false,
          },
        replaceRange: (start, end, text, options) => {
          const editor = editorRef.current;
          if (!editor) return false;
          const applied = editor.replaceRange(start, end, text, options);
          lastSyncedValueRef.current = editor.getText();
          return applied;
        },
        setSelection: (start, end) => {
          editorRef.current?.setSelection(start, end);
        },
        setDraft: (text, options) => {
          const editor = editorRef.current;
          if (!editor) return;
          editor.setDraft(text, options);
          lastSyncedValueRef.current = editor.getText();
        },
        focus: (placement) => {
          editorRef.current?.focus(placement);
        },
        flush: () => {
          editorRef.current?.flush();
        },
        isComposing: () => editorRef.current?.isComposing() ?? false,
      }),
      [],
    );

    const showPlaceholder = value.length === 0;

    return (
      <div className={css.scroll} data-group-composer-scroll="">
        <div className={css.grow}>
          <div
            ref={mountRef}
            className={clsx(composerMarkdownSurfaceClassName, css.input, "ProseMirror")}
            role="textbox"
            aria-multiline="true"
            aria-label={placeholder}
            aria-readonly={disabled || undefined}
            aria-disabled={disabled || undefined}
            tabIndex={0}
            data-group-composer-input=""
            onClick={() => {
              if (disabled) return;
              const editor = editorRef.current;
              if (editor) callbacksRef.current.onClick?.(editor.getSelection());
            }}
          />
          {showPlaceholder && (
            <div aria-hidden="true" className={css.placeholder} data-group-composer-placeholder="">
              {placeholder}
            </div>
          )}
        </div>
      </div>
    );
  },
);
