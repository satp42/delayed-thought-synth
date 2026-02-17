// T019: Repository tests for JournalRepository
// Tests create, upsertEntry, getById, getLatestTodayEntry, getOldestPendingEntry,
// countPending, updateStatus, soft delete, multiple entries per day

import { createTestDatabase, type TestDatabase } from '../helpers/test-database';
import { JournalRepository } from '../../src/repositories/JournalRepository';
import type { JournalEntryRow } from '../../src/types/database.types';

describe('JournalRepository', () => {
  let testDb: TestDatabase;
  let repo: JournalRepository;

  beforeEach(() => {
    testDb = createTestDatabase();
    repo = new JournalRepository(testDb.db);
  });

  afterEach(() => {
    testDb.close();
  });

  describe('create', () => {
    it('should create a new journal entry with body and timezone', () => {
      const entry = repo.create('Hello world', 'America/New_York');
      expect(entry).toBeDefined();
      expect(entry.id).toBeTruthy();
      expect(entry.body).toBe('Hello world');
      expect(entry.timezone).toBe('America/New_York');
      expect(entry.processing_status).toBe('pending');
      expect(entry.word_count).toBe(0); // word_count set by default
      expect(entry.created_at).toBeTruthy();
    });

    it('should create an entry with empty body', () => {
      const entry = repo.create('', 'America/Chicago');
      expect(entry).toBeDefined();
      expect(entry.body).toBe('');
    });

    it('should generate unique IDs for each entry', () => {
      const entry1 = repo.create('Entry 1', 'UTC');
      const entry2 = repo.create('Entry 2', 'UTC');
      expect(entry1.id).not.toBe(entry2.id);
    });
  });

  describe('upsertEntry', () => {
    it('should update an existing entry', () => {
      const entry = repo.create('Original text', 'UTC');
      const updated = repo.upsertEntry(entry.id, {
        body: 'Updated text',
        wordCount: 2,
        charCount: 12,
      });
      expect(updated).toBeDefined();
      expect(updated!.body).toBe('Updated text');
      expect(updated!.word_count).toBe(2);
      expect(updated!.char_count).toBe(12);
    });

    it('should create a new entry if id does not exist', () => {
      const result = repo.upsertEntry('new-entry-id', {
        body: 'New entry',
        wordCount: 2,
        charCount: 9,
      });
      expect(result).toBeDefined();
      expect(result!.id).toBe('new-entry-id');
      expect(result!.body).toBe('New entry');
    });

    it('should preserve other fields on update', () => {
      const entry = repo.create('Hello', 'America/New_York');
      repo.upsertEntry(entry.id, {
        body: 'Updated body',
        wordCount: 2,
        charCount: 12,
      });
      const fetched = repo.getById(entry.id);
      expect(fetched!.timezone).toBe('America/New_York');
      expect(fetched!.processing_status).toBe('pending');
    });
  });

  describe('getById', () => {
    it('should return entry by id', () => {
      const entry = repo.create('Test body', 'UTC');
      const fetched = repo.getById(entry.id);
      expect(fetched).toBeDefined();
      expect(fetched!.id).toBe(entry.id);
      expect(fetched!.body).toBe('Test body');
    });

    it('should return null for nonexistent id', () => {
      const fetched = repo.getById('nonexistent-id');
      expect(fetched).toBeNull();
    });

    it('should not return soft-deleted entries', () => {
      const entry = repo.create('To be deleted', 'UTC');
      repo.markDeleted(entry.id);
      const fetched = repo.getById(entry.id);
      expect(fetched).toBeNull();
    });
  });

  describe('getLatestTodayEntry', () => {
    it('should return the most recent entry created today', () => {
      const entry1 = repo.create('First entry today', 'UTC');
      const entry2 = repo.create('Second entry today', 'UTC');
      const latest = repo.getLatestTodayEntry();
      expect(latest).toBeDefined();
      // The latest entry should be the one created most recently
      expect(latest!.id).toBe(entry2.id);
    });

    it('should return null when no entries exist today', () => {
      // Insert an entry with a past date
      testDb.db
        .prepare(
          "INSERT INTO journal_entries (id, body, created_at) VALUES ('old-entry', 'old text', '2020-01-01T10:00:00.000')"
        )
        .run();
      const latest = repo.getLatestTodayEntry();
      expect(latest).toBeNull();
    });

    it('should not return soft-deleted entries', () => {
      const entry = repo.create('Deleted today entry', 'UTC');
      repo.markDeleted(entry.id);
      const latest = repo.getLatestTodayEntry();
      expect(latest).toBeNull();
    });
  });

  describe('getOldestPendingEntry', () => {
    it('should return the oldest entry with pending status', () => {
      // Create entries with different statuses
      const pending1 = repo.create('Pending 1', 'UTC');
      repo.create('Pending 2', 'UTC');

      // Mark one as processed
      const processed = repo.create('Processed', 'UTC');
      repo.updateStatus(processed.id, 'processed');

      const oldest = repo.getOldestPendingEntry();
      expect(oldest).toBeDefined();
      expect(oldest!.id).toBe(pending1.id);
    });

    it('should return null when no pending entries exist', () => {
      const entry = repo.create('Processed entry', 'UTC');
      repo.updateStatus(entry.id, 'processed');
      const oldest = repo.getOldestPendingEntry();
      expect(oldest).toBeNull();
    });

    it('should not return soft-deleted pending entries', () => {
      const entry = repo.create('Deleted pending', 'UTC');
      repo.markDeleted(entry.id);
      const oldest = repo.getOldestPendingEntry();
      expect(oldest).toBeNull();
    });
  });

  describe('countPending', () => {
    it('should return 0 when no pending entries', () => {
      expect(repo.countPending()).toBe(0);
    });

    it('should count all pending entries', () => {
      repo.create('Pending 1', 'UTC');
      repo.create('Pending 2', 'UTC');
      repo.create('Pending 3', 'UTC');
      expect(repo.countPending()).toBe(3);
    });

    it('should not count processed entries', () => {
      repo.create('Pending', 'UTC');
      const processed = repo.create('Processed', 'UTC');
      repo.updateStatus(processed.id, 'processed');
      expect(repo.countPending()).toBe(1);
    });

    it('should not count soft-deleted entries', () => {
      const entry = repo.create('Pending deleted', 'UTC');
      repo.create('Pending active', 'UTC');
      repo.markDeleted(entry.id);
      expect(repo.countPending()).toBe(1);
    });
  });

  describe('updateStatus', () => {
    it('should update processing status', () => {
      const entry = repo.create('Test', 'UTC');
      repo.updateStatus(entry.id, 'processing');
      const fetched = repo.getById(entry.id);
      expect(fetched!.processing_status).toBe('processing');
    });

    it('should transition through all valid statuses', () => {
      const entry = repo.create('Test', 'UTC');
      const statuses = ['processing', 'processed', 'skipped', 'failed', 'pending'] as const;
      for (const status of statuses) {
        repo.updateStatus(entry.id, status);
        const fetched = repo.getById(entry.id);
        expect(fetched!.processing_status).toBe(status);
      }
    });
  });

  describe('markDeleted', () => {
    it('should soft delete an entry by setting deleted_at', () => {
      const entry = repo.create('To delete', 'UTC');
      repo.markDeleted(entry.id);

      // Should not appear in normal getById
      const fetched = repo.getById(entry.id);
      expect(fetched).toBeNull();

      // But should still exist in the database with deleted_at set
      const raw = testDb.db
        .prepare('SELECT * FROM journal_entries WHERE id = ?')
        .get(entry.id) as JournalEntryRow;
      expect(raw).toBeDefined();
      expect(raw.deleted_at).toBeTruthy();
    });
  });

  describe('multiple entries per day', () => {
    it('should support multiple entries on the same day', () => {
      const entry1 = repo.create('Morning thoughts', 'UTC');
      const entry2 = repo.create('Evening reflections', 'UTC');

      const fetched1 = repo.getById(entry1.id);
      const fetched2 = repo.getById(entry2.id);

      expect(fetched1).toBeDefined();
      expect(fetched2).toBeDefined();
      expect(fetched1!.id).not.toBe(fetched2!.id);
    });
  });
});
