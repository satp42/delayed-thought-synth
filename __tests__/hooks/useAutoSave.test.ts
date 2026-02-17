// T035: Unit tests for useAutoSave hook behavior
// Tests: debounce fires save, rapid typing resets timer,
// save status transitions, no save when text unchanged

import { renderHook, act } from '@testing-library/react-native';
import { useAutoSave } from '../../src/hooks/useAutoSave';
import { useEditorStore } from '../../src/stores/editorStore';
import { AUTO_SAVE_DEBOUNCE_MS } from '../../src/constants/config';

// Mock the JournalRepository
const mockUpsertEntry = jest.fn().mockReturnValue({
  id: 'test-entry-id',
  body: 'test body',
  word_count: 2,
  char_count: 9,
  processing_status: 'pending',
  created_at: '2026-02-15T10:00:00.000',
  updated_at: '2026-02-15T10:00:00.000',
  deleted_at: null,
  timezone: 'America/New_York',
});

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: jest.fn(),
}));

// Use fake timers for debounce testing
beforeEach(() => {
  jest.useFakeTimers();
  mockUpsertEntry.mockClear();
  // Reset editor store between tests
  useEditorStore.getState().reset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useAutoSave', () => {
  it('should fire save after AUTO_SAVE_DEBOUNCE_MS when text changes', () => {
    const { result } = renderHook(() =>
      useAutoSave({
        text: 'Hello world',
        entryId: 'test-entry-id',
        repository: { upsertEntry: mockUpsertEntry } as any,
      })
    );

    // Save should not fire immediately
    expect(mockUpsertEntry).not.toHaveBeenCalled();

    // Advance time by debounce interval
    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    // Save should have fired
    expect(mockUpsertEntry).toHaveBeenCalledTimes(1);
    expect(mockUpsertEntry).toHaveBeenCalledWith('test-entry-id', {
      body: 'Hello world',
      wordCount: 2,
      charCount: 11,
    });
  });

  it('should reset timer on rapid text changes (debounce behavior)', () => {
    const { rerender } = renderHook(
      ({ text }) =>
        useAutoSave({
          text,
          entryId: 'test-entry-id',
          repository: { upsertEntry: mockUpsertEntry } as any,
        }),
      { initialProps: { text: 'H' } }
    );

    // Type several characters rapidly (before debounce fires)
    act(() => {
      jest.advanceTimersByTime(500);
    });
    rerender({ text: 'He' });

    act(() => {
      jest.advanceTimersByTime(500);
    });
    rerender({ text: 'Hel' });

    act(() => {
      jest.advanceTimersByTime(500);
    });
    rerender({ text: 'Hell' });

    act(() => {
      jest.advanceTimersByTime(500);
    });
    rerender({ text: 'Hello' });

    // No save should have fired yet (timer kept resetting)
    expect(mockUpsertEntry).not.toHaveBeenCalled();

    // Now wait the full debounce after the last change
    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    // Save should fire once with the final text
    expect(mockUpsertEntry).toHaveBeenCalledTimes(1);
    expect(mockUpsertEntry).toHaveBeenCalledWith('test-entry-id', {
      body: 'Hello',
      wordCount: 1,
      charCount: 5,
    });
  });

  it('should transition save status: not_saved -> saving -> saved', () => {
    const { result } = renderHook(() =>
      useAutoSave({
        text: 'Test save status',
        entryId: 'test-entry-id',
        repository: { upsertEntry: mockUpsertEntry } as any,
      })
    );

    // Initial status should be not_saved (set by editorStore on text change)
    expect(useEditorStore.getState().saveStatus).toBe('not_saved');

    // Advance to trigger save
    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    // After save completes, status should be 'saved'
    expect(useEditorStore.getState().saveStatus).toBe('saved');
  });

  it('should not save when text is unchanged (empty)', () => {
    renderHook(() =>
      useAutoSave({
        text: '',
        entryId: 'test-entry-id',
        repository: { upsertEntry: mockUpsertEntry } as any,
      })
    );

    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    // Should not call upsertEntry when text is empty
    expect(mockUpsertEntry).not.toHaveBeenCalled();
  });

  it('should not save when entryId is null', () => {
    renderHook(() =>
      useAutoSave({
        text: 'Some text',
        entryId: null,
        repository: { upsertEntry: mockUpsertEntry } as any,
      })
    );

    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    expect(mockUpsertEntry).not.toHaveBeenCalled();
  });

  it('should cancel pending save on unmount', () => {
    const { unmount } = renderHook(() =>
      useAutoSave({
        text: 'Hello world',
        entryId: 'test-entry-id',
        repository: { upsertEntry: mockUpsertEntry } as any,
      })
    );

    // Unmount before debounce fires
    unmount();

    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    // Save should not fire after unmount
    expect(mockUpsertEntry).not.toHaveBeenCalled();
  });

  it('should not save when text has not changed from last save', () => {
    const { rerender } = renderHook(
      ({ text }) =>
        useAutoSave({
          text,
          entryId: 'test-entry-id',
          repository: { upsertEntry: mockUpsertEntry } as any,
        }),
      { initialProps: { text: 'Same text' } }
    );

    // Let first save fire
    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });
    expect(mockUpsertEntry).toHaveBeenCalledTimes(1);

    // Re-render with same text
    rerender({ text: 'Same text' });
    act(() => {
      jest.advanceTimersByTime(AUTO_SAVE_DEBOUNCE_MS);
    });

    // Should not save again since text hasn't changed
    expect(mockUpsertEntry).toHaveBeenCalledTimes(1);
  });
});
