// T020: Repository tests for ReflectionRepository
// Tests create, getByEntryId, getUnread, countUnread, markAsRead, cascade delete

import { createTestDatabase, type TestDatabase } from '../helpers/test-database';
import { JournalRepository } from '../../src/repositories/JournalRepository';
import { ReflectionRepository } from '../../src/repositories/ReflectionRepository';

describe('ReflectionRepository', () => {
  let testDb: TestDatabase;
  let journalRepo: JournalRepository;
  let reflectionRepo: ReflectionRepository;

  beforeEach(() => {
    testDb = createTestDatabase();
    journalRepo = new JournalRepository(testDb.db);
    reflectionRepo = new ReflectionRepository(testDb.db);
  });

  afterEach(() => {
    testDb.close();
  });

  // Helper: create an entry and return its id
  const createEntry = (body: string = 'Test entry body'): string => {
    const entry = journalRepo.create(body, 'UTC');
    return entry.id;
  };

  describe('create', () => {
    it('should create a reflection linked to an entry', () => {
      const entryId = createEntry();
      const reflection = reflectionRepo.create({
        entryId,
        summary: 'A thoughtful summary',
        themesJson: JSON.stringify(['gratitude', 'mindfulness']),
        questionsJson: JSON.stringify(['What made you grateful today?']),
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      expect(reflection).toBeDefined();
      expect(reflection.id).toBeTruthy();
      expect(reflection.entry_id).toBe(entryId);
      expect(reflection.summary).toBe('A thoughtful summary');
      expect(reflection.is_read).toBe(0);
    });

    it('should throw if entry_id does not exist', () => {
      expect(() => {
        reflectionRepo.create({
          entryId: 'nonexistent-entry',
          summary: 'Bad reflection',
          themesJson: '[]',
          questionsJson: '[]',
          modelUsed: 'Qwen3-4B',
          quantization: 'q4_k_m',
        });
      }).toThrow();
    });
  });

  describe('getByEntryId', () => {
    it('should return reflections for a specific entry', () => {
      const entryId = createEntry();
      reflectionRepo.create({
        entryId,
        summary: 'Summary 1',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      const reflections = reflectionRepo.getByEntryId(entryId);
      expect(reflections).toHaveLength(1);
      expect(reflections[0].entry_id).toBe(entryId);
    });

    it('should return empty array for entry with no reflections', () => {
      const entryId = createEntry();
      const reflections = reflectionRepo.getByEntryId(entryId);
      expect(reflections).toHaveLength(0);
    });
  });

  describe('getUnread', () => {
    it('should return only unread reflections', () => {
      const entryId1 = createEntry('Entry 1');
      const entryId2 = createEntry('Entry 2');

      const ref1 = reflectionRepo.create({
        entryId: entryId1,
        summary: 'Unread summary',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      reflectionRepo.create({
        entryId: entryId2,
        summary: 'Read summary',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      // Mark the second as read
      const allUnread = reflectionRepo.getUnread();
      expect(allUnread).toHaveLength(2);

      reflectionRepo.markAsRead(allUnread[1].id);

      const unreadAfter = reflectionRepo.getUnread();
      expect(unreadAfter).toHaveLength(1);
    });

    it('should return empty array when all are read', () => {
      const entryId = createEntry();
      const ref = reflectionRepo.create({
        entryId,
        summary: 'Summary',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });
      reflectionRepo.markAsRead(ref.id);

      const unread = reflectionRepo.getUnread();
      expect(unread).toHaveLength(0);
    });

    it('should include entry date information via join', () => {
      const entryId = createEntry('Test for join');
      reflectionRepo.create({
        entryId,
        summary: 'Summary with join',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      const unread = reflectionRepo.getUnread();
      expect(unread).toHaveLength(1);
      // The result should include entry_created_at from the join
      expect(unread[0].entry_created_at).toBeTruthy();
    });
  });

  describe('countUnread', () => {
    it('should return 0 when no reflections exist', () => {
      expect(reflectionRepo.countUnread()).toBe(0);
    });

    it('should count unread reflections', () => {
      const entryId1 = createEntry('Entry 1');
      const entryId2 = createEntry('Entry 2');

      reflectionRepo.create({
        entryId: entryId1,
        summary: 'Summary 1',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });
      reflectionRepo.create({
        entryId: entryId2,
        summary: 'Summary 2',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      expect(reflectionRepo.countUnread()).toBe(2);
    });

    it('should not count read reflections', () => {
      const entryId = createEntry();
      const ref = reflectionRepo.create({
        entryId,
        summary: 'Summary',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });
      reflectionRepo.markAsRead(ref.id);
      expect(reflectionRepo.countUnread()).toBe(0);
    });
  });

  describe('markAsRead', () => {
    it('should mark a reflection as read', () => {
      const entryId = createEntry();
      const ref = reflectionRepo.create({
        entryId,
        summary: 'Summary',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      reflectionRepo.markAsRead(ref.id);

      const reflections = reflectionRepo.getByEntryId(entryId);
      expect(reflections[0].is_read).toBe(1);
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all reflections as read', () => {
      const entryId1 = createEntry('Entry 1');
      const entryId2 = createEntry('Entry 2');

      reflectionRepo.create({
        entryId: entryId1,
        summary: 'Summary 1',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });
      reflectionRepo.create({
        entryId: entryId2,
        summary: 'Summary 2',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      reflectionRepo.markAllAsRead();
      expect(reflectionRepo.countUnread()).toBe(0);
    });
  });

  describe('cascade delete', () => {
    it('should delete reflections when parent entry is deleted from database', () => {
      const entryId = createEntry();
      const ref = reflectionRepo.create({
        entryId,
        summary: 'Will be cascade deleted',
        themesJson: '[]',
        questionsJson: '[]',
        modelUsed: 'Qwen3-4B',
        quantization: 'q4_k_m',
      });

      // Hard delete the entry (not soft delete)
      testDb.db.prepare('DELETE FROM journal_entries WHERE id = ?').run(entryId);

      // Reflection should be cascade deleted
      const reflections = reflectionRepo.getByEntryId(entryId);
      expect(reflections).toHaveLength(0);
    });
  });
});
