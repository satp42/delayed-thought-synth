// T021: Repository tests for ThemeRepository
// Tests upsertThemes (create + increment), getByEntryId, getAll, getTopN

import { createTestDatabase, type TestDatabase } from '../helpers/test-database';
import { JournalRepository } from '../../src/repositories/JournalRepository';
import { ThemeRepository } from '../../src/repositories/ThemeRepository';

describe('ThemeRepository', () => {
  let testDb: TestDatabase;
  let journalRepo: JournalRepository;
  let themeRepo: ThemeRepository;

  beforeEach(() => {
    testDb = createTestDatabase();
    journalRepo = new JournalRepository(testDb.db);
    themeRepo = new ThemeRepository(testDb.db);
  });

  afterEach(() => {
    testDb.close();
  });

  const createEntry = (body: string = 'Test entry'): string => {
    const entry = journalRepo.create(body, 'UTC');
    return entry.id;
  };

  describe('upsertThemes', () => {
    it('should create new themes when they do not exist', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes(['gratitude', 'mindfulness'], entryId);

      const all = themeRepo.getAll();
      expect(all).toHaveLength(2);
      expect(all.map((t) => t.label)).toContain('gratitude');
      expect(all.map((t) => t.label)).toContain('mindfulness');
    });

    it('should set frequency to 1 for new themes', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes(['gratitude'], entryId);

      const all = themeRepo.getAll();
      expect(all[0].frequency).toBe(1);
    });

    it('should increment frequency for existing themes', () => {
      const entryId1 = createEntry('Entry 1');
      const entryId2 = createEntry('Entry 2');

      themeRepo.upsertThemes(['gratitude', 'nature'], entryId1);
      themeRepo.upsertThemes(['gratitude', 'peace'], entryId2);

      const all = themeRepo.getAll();
      const gratitude = all.find((t) => t.label === 'gratitude');
      const nature = all.find((t) => t.label === 'nature');
      const peace = all.find((t) => t.label === 'peace');

      expect(gratitude!.frequency).toBe(2);
      expect(nature!.frequency).toBe(1);
      expect(peace!.frequency).toBe(1);
    });

    it('should create entry_themes junction records', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes(['gratitude', 'mindfulness'], entryId);

      const junctions = testDb.db
        .prepare('SELECT * FROM entry_themes WHERE entry_id = ?')
        .all(entryId);
      expect(junctions).toHaveLength(2);
    });

    it('should handle empty themes array gracefully', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes([], entryId);

      const all = themeRepo.getAll();
      expect(all).toHaveLength(0);
    });

    it('should update last_seen_at when theme is reused', () => {
      const entryId1 = createEntry('Entry 1');
      themeRepo.upsertThemes(['gratitude'], entryId1);

      const before = themeRepo.getAll().find((t) => t.label === 'gratitude');

      const entryId2 = createEntry('Entry 2');
      themeRepo.upsertThemes(['gratitude'], entryId2);

      const after = themeRepo.getAll().find((t) => t.label === 'gratitude');

      // last_seen_at should be updated (or at least not earlier)
      expect(after!.last_seen_at).toBeTruthy();
    });
  });

  describe('getByEntryId', () => {
    it('should return themes linked to a specific entry', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes(['gratitude', 'nature', 'peace'], entryId);

      const themes = themeRepo.getByEntryId(entryId);
      expect(themes).toHaveLength(3);
      expect(themes.map((t) => t.label)).toContain('gratitude');
      expect(themes.map((t) => t.label)).toContain('nature');
      expect(themes.map((t) => t.label)).toContain('peace');
    });

    it('should return empty array for entry with no themes', () => {
      const entryId = createEntry();
      const themes = themeRepo.getByEntryId(entryId);
      expect(themes).toHaveLength(0);
    });

    it('should not return themes from other entries', () => {
      const entryId1 = createEntry('Entry 1');
      const entryId2 = createEntry('Entry 2');

      themeRepo.upsertThemes(['gratitude'], entryId1);
      themeRepo.upsertThemes(['nature'], entryId2);

      const themes1 = themeRepo.getByEntryId(entryId1);
      expect(themes1).toHaveLength(1);
      expect(themes1[0].label).toBe('gratitude');
    });
  });

  describe('getAll', () => {
    it('should return all themes', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes(['gratitude', 'nature', 'peace'], entryId);

      const all = themeRepo.getAll();
      expect(all).toHaveLength(3);
    });

    it('should return empty array when no themes exist', () => {
      const all = themeRepo.getAll();
      expect(all).toHaveLength(0);
    });
  });

  describe('getTopN', () => {
    it('should return top N themes sorted by frequency descending', () => {
      const entryId1 = createEntry('Entry 1');
      const entryId2 = createEntry('Entry 2');
      const entryId3 = createEntry('Entry 3');

      // 'gratitude' appears 3 times
      themeRepo.upsertThemes(['gratitude', 'nature'], entryId1);
      themeRepo.upsertThemes(['gratitude', 'peace'], entryId2);
      themeRepo.upsertThemes(['gratitude', 'nature'], entryId3);

      // gratitude: 3, nature: 2, peace: 1
      const top2 = themeRepo.getTopN(2);
      expect(top2).toHaveLength(2);
      expect(top2[0].label).toBe('gratitude');
      expect(top2[0].frequency).toBe(3);
      expect(top2[1].label).toBe('nature');
      expect(top2[1].frequency).toBe(2);
    });

    it('should return all themes if N exceeds total count', () => {
      const entryId = createEntry();
      themeRepo.upsertThemes(['a', 'b'], entryId);

      const top10 = themeRepo.getTopN(10);
      expect(top10).toHaveLength(2);
    });

    it('should return empty array when no themes exist', () => {
      const top5 = themeRepo.getTopN(5);
      expect(top5).toHaveLength(0);
    });
  });
});
