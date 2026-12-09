import { useEffect, useRef, useState } from 'react';
import type { HarnessId } from '@studio/events';
import { Button, type ButtonProps } from '@astryxdesign/core/Button';
import { Icon, type IconType } from '@astryxdesign/core/Icon';
import { Submenu } from '../menu/Submenu.jsx';
import { MENU_ITEM_STYLE, MenuHeading, MenuRow } from '../menu/composerMenuRow.js';
import { t } from '@studio/i18n';
import { MENU_PANEL } from '../menu/surface.js';
import { usePopoverMenu } from '../menu/usePopoverMenu.js';
import type { ComposerModelRow } from './composerControls.js';
import type { ComposerPermissionControl } from './composerControls.js';
import { PermissionRow } from './PermissionRow.js';
import { modelMarkIcon } from '../icons/glyphs.js';

const POPOUT_ITEM_STYLE = { minWidth: 110 } as const;
const SEARCH_THRESHOLD = 8;
const MODEL_LIST_SCROLL_STYLE = { maxHeight: 280, overflowY: 'auto' } as const;
const SEARCH_WRAP_STYLE = { padding: 'var(--spacing-1) var(--spacing-2)' } as const;
const SEARCH_INPUT_STYLE = {
  width: '100%',
  boxSizing: 'border-box',
  padding: 'var(--spacing-1) var(--spacing-2)',
  borderRadius: 'var(--radius-element)',
  border: 'var(--border-width) solid var(--color-border)',
  background: 'transparent',
  color: 'inherit',
  fontSize: 'var(--text-supporting-size)',
  outline: 'none',
} as const;
const EMPTY_SEARCH_STYLE = {
  padding: 'var(--spacing-2)',
  fontSize: 'var(--text-supporting-size)',
  color: 'var(--color-text-gray)',
} as const;

export interface ComposerAgentAction {
  harness: HarnessId;
  ready: boolean;
  isDisabled: boolean;
  onClick: () => void;
}

export function ModelEffortMenu({
  icon,
  label,
  size,
  testId,
  modelRows,
  isDisabled,
  buttonStyle,
  permission,
  agentAction,
}: {
  icon: IconType;
  label: string;
  size: number;
  testId: string;
  modelRows: ComposerModelRow[];
  isDisabled: boolean;
  buttonStyle?: ButtonProps['style'];
  permission?: ComposerPermissionControl;
  agentAction?: ComposerAgentAction;
}): React.JSX.Element {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');

  const menu = usePopoverMenu({ hasSubmenus: true });
  const showSearch = modelRows.length > SEARCH_THRESHOLD;
  const trimmedQuery = query.trim().toLowerCase();
  const visibleModelRows =
    showSearch && trimmedQuery !== ''
      ? modelRows.filter(
          (row) =>
            row.label.toLowerCase().includes(trimmedQuery) ||
            row.value.toLowerCase().includes(trimmedQuery),
        )
      : modelRows;

  useEffect(() => {
    if (!menu.isOpen) {
      setQuery('');
      return;
    }
    if (showSearch) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [menu.isOpen, showSearch]);

  function closeAll(): void {
    setQuery('');
    menu.hide();
  }

  return (
    <>
      <Button
        ref={(el: HTMLButtonElement | null) => {
          buttonRef.current = el;
          menu.triggerRef(el);
        }}
        label={label}
        size="sm"
        variant="ghost"
        isDisabled={isDisabled && (permission === undefined || permission.rows.length === 0) && agentAction === undefined}
        style={buttonStyle}
        // `inherit` rides the button's ink, so the glyph brightens with the label on hover.
        icon={<Icon icon={icon} color="inherit" style={{ width: size, height: size, flexShrink: 0 }} />}
        aria-haspopup="menu"
        aria-expanded={menu.isOpen}
        data-testid={testId}
        onClick={() => {
          if (menu.isOpen) {
            closeAll();
          } else {
            menu.openAndFocus();
          }
        }}
        onKeyDown={menu.onTriggerKeyDown}
      />
      {menu.render(
        <div
          {...menu.list}
          aria-label={t('chat.composer.menu.label')}
          style={MENU_PANEL}
        >
          {modelRows.length > 0 && <MenuHeading label={t('chat.composer.menu.heading')} />}
          {showSearch && (
            <div style={SEARCH_WRAP_STYLE}>
              <input
                ref={searchRef}
                type="search"
                value={query}
                placeholder="Search models..."
                aria-label="Search models"
                data-testid="chat-model-search"
                style={SEARCH_INPUT_STYLE}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    closeAll();
                    return;
                  }
                  if (event.key === 'Enter' && visibleModelRows.length > 0) {
                    event.preventDefault();
                    visibleModelRows[0]?.onClick();
                    closeAll();
                    return;
                  }
                  if (event.key === 'ArrowDown') return;
                  event.stopPropagation();
                }}
              />
            </div>
          )}
          <div style={showSearch ? MODEL_LIST_SCROLL_STYLE : undefined}>
          {showSearch && visibleModelRows.length === 0 ? (
            <div style={EMPTY_SEARCH_STYLE}>No matching models</div>
          ) : null}
          {visibleModelRows.map((row) => {
            const menuRow = (
              <MenuRow
                label={row.label}
                isSelected={row.isSelected}
                hasPopout={row.effortOptions.length > 0}
                testId="chat-model-row"
                value={row.value}
                onClick={() => {
                  row.onClick();
                  closeAll();
                }}
              />
            );
            if (row.effortOptions.length === 0) {
              return <div key={row.value}>{menuRow}</div>;
            }
            return (
              // `Submenu` carries no hover timers; open/close timers flashed the previous row's options.
              <Submenu
                key={row.value}
                label={t('chat.composer.effort.menu.label', { model: row.label })}
                isParentOpen={menu.isOpen}
                row={menuRow}
              >
                <MenuHeading label={t('chat.composer.effort.menu.heading')} />
                {row.effortOptions.map((option) => (
                  <MenuRow
                    key={option.level ?? 'default'}
                    label={option.label}
                    isSelected={option.isSelected}
                    style={POPOUT_ITEM_STYLE}
                    testId="chat-effort-row"
                    value={option.level ?? 'default'}
                    onClick={() => {
                      option.onClick();
                      closeAll();
                    }}
                  />
                ))}
              </Submenu>
            );
          })}
          </div>
          {agentAction === undefined ? null : (
            <div role="group" style={modelRows.length > 0 ? { borderBlockStart: 'var(--border-width) solid var(--color-border)', marginBlockStart: 'var(--spacing-1)', paddingBlockStart: 'var(--spacing-1)' } : undefined}>
              <MenuRow
                label={t(agentAction.ready ? 'chat.error.useOther' : 'chat.error.setUpOther', { other: t(agentAction.harness === 'codex' ? 'agent.name.codex' : 'agent.name.claude') })}
                {...(agentAction.ready ? { description: t('chat.composer.agent.consequence') } : {})}
                icon={modelMarkIcon(agentAction.harness)}
                style={{ ...MENU_ITEM_STYLE, cursor: agentAction.isDisabled ? 'default' : 'pointer' }}
                isSelected={false}
                isDisabled={agentAction.isDisabled}
                testId="chat-switch-agent"
                value={agentAction.harness}
                onClick={() => {
                  if (agentAction.isDisabled) return;
                  closeAll();
                  agentAction.onClick();
                }}
              />
            </div>
          )}
          {permission?.label === undefined ? null : <PermissionRow control={permission} />}
        </div>,
        { placement: 'below', alignment: 'center' },
      )}
    </>
  );
}
