// T058: Unit tests for useProcessingStatus hook
// Verifies correct status string for each FR-049 state:
// 1. "Ready to process tonight" (charging + pending)
// 2. "Processing... N of M" (active job)
// 3. "Complete -- N reflections ready" (done, unread)
// 4. "Will process when charging tonight" (not charging + pending)
// 5. Hidden (no pending, no unread)

import { renderHook } from '@testing-library/react-native';
import { useProcessingStatus } from '../../src/hooks/useProcessingStatus';

// --- Mock expo-battery ---
const mockBatteryState = jest.fn();
jest.mock('expo-battery', () => ({
  getBatteryStateAsync: jest.fn(),
  BatteryState: {
    CHARGING: 2,
    UNPLUGGED: 1,
    FULL: 3,
    UNKNOWN: 0,
  },
  useBatteryState: () => mockBatteryState(),
}));

// --- Mock processingStore ---
let mockProcessingState = {
  isProcessing: false,
  pendingCount: 0,
  lastProcessedAt: null as string | null,
  lastError: null as string | null,
};

jest.mock('../../src/stores/processingStore', () => ({
  useProcessingStore: Object.assign(
    jest.fn((selector: (state: typeof mockProcessingState) => unknown) =>
      selector(mockProcessingState)
    ),
    {
      getState: jest.fn(() => mockProcessingState),
    }
  ),
}));

// --- Mock ReflectionRepository ---
// We need countUnread to return a dynamic value
const mockCountUnread = jest.fn().mockReturnValue(0);
jest.mock('../../src/repositories/ReflectionRepository', () => ({
  ReflectionRepository: jest.fn().mockImplementation(() => ({
    countUnread: () => mockCountUnread(),
    getUnread: jest.fn().mockReturnValue([]),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    create: jest.fn(),
    getByEntryId: jest.fn().mockReturnValue([]),
  })),
}));

// --- Mock expo-sqlite ---
jest.mock('expo-sqlite', () => ({
  useSQLiteContext: jest.fn(() => ({})),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockProcessingState = {
    isProcessing: false,
    pendingCount: 0,
    lastProcessedAt: null,
    lastError: null,
  };
  mockCountUnread.mockReturnValue(0);
  mockBatteryState.mockReturnValue(1); // UNPLUGGED by default
});

describe('useProcessingStatus', () => {
  it('should return "Ready to process tonight" when charging with pending entries', () => {
    // State 1: charging + entries pending
    mockBatteryState.mockReturnValue(2); // CHARGING
    mockProcessingState = {
      ...mockProcessingState,
      pendingCount: 3,
      isProcessing: false,
    };
    mockCountUnread.mockReturnValue(0);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.statusMessage).toBe('Ready to process tonight');
    expect(result.current.statusType).toBe('ready');
    expect(result.current.isVisible).toBe(true);
  });

  it('should return "Processing..." when actively processing', () => {
    // State 2: active processing job
    mockBatteryState.mockReturnValue(2); // CHARGING
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: true,
      pendingCount: 5,
    };
    mockCountUnread.mockReturnValue(0);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.statusMessage).toContain('Processing...');
    expect(result.current.statusType).toBe('processing');
    expect(result.current.isVisible).toBe(true);
  });

  it('should return "Complete -- N reflections ready" when done with unread', () => {
    // State 3: done, unread reflections exist
    mockBatteryState.mockReturnValue(1); // UNPLUGGED
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: false,
      pendingCount: 0,
    };
    mockCountUnread.mockReturnValue(3);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.statusMessage).toBe('Complete -- 3 reflections ready');
    expect(result.current.statusType).toBe('complete');
    expect(result.current.isVisible).toBe(true);
  });

  it('should return "Will process when charging tonight" when not charging with pending', () => {
    // State 4: not charging + entries pending
    mockBatteryState.mockReturnValue(1); // UNPLUGGED
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: false,
      pendingCount: 2,
    };
    mockCountUnread.mockReturnValue(0);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.statusMessage).toBe('Will process when charging tonight');
    expect(result.current.statusType).toBe('waiting');
    expect(result.current.isVisible).toBe(true);
  });

  it('should be hidden when no pending entries and no unread reflections', () => {
    // State 5: hidden
    mockBatteryState.mockReturnValue(1); // UNPLUGGED
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: false,
      pendingCount: 0,
    };
    mockCountUnread.mockReturnValue(0);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.isVisible).toBe(false);
  });

  it('should show "Complete -- 1 reflection ready" for single reflection', () => {
    mockBatteryState.mockReturnValue(1);
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: false,
      pendingCount: 0,
    };
    mockCountUnread.mockReturnValue(1);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.statusMessage).toBe('Complete -- 1 reflection ready');
    expect(result.current.statusType).toBe('complete');
    expect(result.current.isVisible).toBe(true);
  });

  it('should prioritize processing state over other states', () => {
    // When processing, it should show processing even if there are unread reflections
    mockBatteryState.mockReturnValue(2); // CHARGING
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: true,
      pendingCount: 3,
    };
    mockCountUnread.mockReturnValue(2);

    const { result } = renderHook(() => useProcessingStatus());

    expect(result.current.statusType).toBe('processing');
    expect(result.current.isVisible).toBe(true);
  });

  it('should prioritize complete state over charging+pending when unread exist', () => {
    // When there are unread reflections AND pending entries, show complete status
    mockBatteryState.mockReturnValue(2); // CHARGING
    mockProcessingState = {
      ...mockProcessingState,
      isProcessing: false,
      pendingCount: 2,
    };
    mockCountUnread.mockReturnValue(3);

    const { result } = renderHook(() => useProcessingStatus());

    // Complete status takes priority because user should see their reflections
    expect(result.current.statusType).toBe('complete');
  });
});
