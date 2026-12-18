import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CURRICULUM_TOPIC_TAGS,
  type CurriculumTopicTag,
} from '../../content/chunking.ts';

/*
 * Seed-time reader for the six proof module files (`content/modules/MOD-0N-*.md`).
 *
 * M02 needs a deterministic way to turn the authored proof content into `learning_modules`,
 * `module_objectives` and `module_sections` without depending on the M14 authoring pipeline. This
 * parser enforces only the parts the seed and this chapter rely on; M14 will replace it with the
 * full parser and lint rules in `scripts/content/parse-module.ts` (F-163).
 */

export const MODULE_METADATA_KEYS = [
  'subject_code',
  'order_index',
  'title',
  'summary',
  'topic_tag',
  'cp_code',
  'cp_element',
  'cp_statement',
  'validation_status',
  'assessment_indicators',
  'estimated_minutes',
  'authoring_source',
] as const;

export const SECTION_CONTENT_TYPES = [
  'text',
  'formula',
  'diagram',
  'procedure',
  'example',
] as const;

export type SectionContentType = (typeof SECTION_CONTENT_TYPES)[number];

export type ParsedCognitiveLevel = 'c1' | 'c2' | 'c3' | 'c4';

export interface ParsedModuleObjective {
  readonly code: string;
  readonly statement: string;
  readonly cognitive_level: ParsedCognitiveLevel;
  readonly order_index: number;
}

export interface ParsedModuleSection {
  readonly heading: string;
  readonly content_type: SectionContentType;
  readonly content_markdown: string;
  readonly order_index: number;
}

export interface ParsedModuleSimulationLink {
  readonly simulation_key: string;
  readonly objective_code: string;
  readonly order_index: number;
  readonly purpose: string;
}

export interface ParsedModuleMetadata {
  readonly subject_code: string;
  readonly order_index: number;
  readonly title: string;
  readonly summary: string;
  readonly topic_tag: CurriculumTopicTag;
  readonly cp_code: string;
  readonly cp_element: string;
  readonly cp_statement: string;
  readonly validation_status: 'provisional' | 'validated';
  readonly assessment_indicators: readonly string[];
  readonly estimated_minutes: number;
  readonly authoring_source: string;
}

export interface ParsedModuleContent {
  readonly source_file: string;
  readonly module_id: string;
  readonly metadata: ParsedModuleMetadata;
  readonly objectives: readonly ParsedModuleObjective[];
  readonly simulation_links: readonly ParsedModuleSimulationLink[];
  readonly sections: readonly ParsedModuleSection[];
}

function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}

function tableCells(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return [];
  return trimmed
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function isSeparatorRow(cells: readonly string[]): boolean {
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function tableRowsUnderHeading(
  source: string,
  heading: string,
  file: string,
): string[][] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start < 0) fail(file, `missing "## ${heading}" section`);
  const rows: string[][] = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/^##\s/.test(line.trim())) break;
    const cells = tableCells(line);
    if (cells.length > 0 && !isSeparatorRow(cells)) rows.push(cells);
  }
  if (rows.length === 0) fail(file, `"## ${heading}" has no table`);
  return rows;
}

function parseMetadata(source: string, file: string): ParsedModuleMetadata {
  const [header, ...body] = tableRowsUnderHeading(source, 'Module Metadata', file);
  if (header === undefined || header[0] !== 'Key' || header[1] !== 'Value') {
    fail(file, 'Module Metadata table must start with | Key | Value |');
  }
  const orderedKeys = body.map((row) => row[0]);
  if (
    orderedKeys.length !== MODULE_METADATA_KEYS.length ||
    orderedKeys.some((key, index) => key !== MODULE_METADATA_KEYS[index])
  ) {
    fail(file, 'Module Metadata keys must appear in the fixed template order');
  }
  const values = new Map<string, string>();
  for (const row of body) {
    if (row.length !== 2 || row[0] === undefined || row[1] === undefined) {
      fail(file, 'Module Metadata rows must have two cells');
    }
    if (values.has(row[0])) fail(file, `duplicate metadata key "${row[0]}"`);
    values.set(row[0], row[1]);
  }
  if (values.size !== MODULE_METADATA_KEYS.length) {
    fail(
      file,
      `Module Metadata must have ${MODULE_METADATA_KEYS.length} keys, found ${values.size}`,
    );
  }
  for (const key of MODULE_METADATA_KEYS) {
    if (!values.has(key)) fail(file, `missing metadata key "${key}"`);
  }
  for (const key of values.keys()) {
    if (!(MODULE_METADATA_KEYS as readonly string[]).includes(key)) {
      fail(file, `unknown metadata key "${key}"`);
    }
  }

  const subjectCode = values.get('subject_code') ?? '';
  if (subjectCode !== 'DDTK') fail(file, 'subject_code must be DDTK');
  const orderIndex = Number(values.get('order_index'));
  if (!Number.isInteger(orderIndex) || orderIndex < 1) {
    fail(file, 'order_index must be a positive integer');
  }
  const estimatedMinutes = Number(values.get('estimated_minutes'));
  if (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 1) {
    fail(file, 'estimated_minutes must be a positive integer');
  }
  const topicTag = values.get('topic_tag') ?? '';
  if (!(CURRICULUM_TOPIC_TAGS as readonly string[]).includes(topicTag)) {
    fail(file, `unknown topic_tag "${topicTag}"`);
  }
  const cpCode = values.get('cp_code') ?? '';
  if (!/^CP-DDTK-\d{2}$/.test(cpCode)) fail(file, 'cp_code must match CP-DDTK-NN');
  const validationStatus = values.get('validation_status') ?? '';
  if (validationStatus !== 'provisional' && validationStatus !== 'validated') {
    fail(file, 'validation_status must be provisional or validated');
  }
  const indicators = (values.get('assessment_indicators') ?? '')
    .split(',')
    .map((indicator) => indicator.trim())
    .filter((indicator) => indicator.length > 0);
  if (indicators.length === 0) fail(file, 'assessment_indicators must not be empty');

  return {
    subject_code: subjectCode,
    order_index: orderIndex,
    title: values.get('title') ?? '',
    summary: values.get('summary') ?? '',
    topic_tag: topicTag as CurriculumTopicTag,
    cp_code: cpCode,
    cp_element: values.get('cp_element') ?? '',
    cp_statement: values.get('cp_statement') ?? '',
    validation_status: validationStatus,
    assessment_indicators: indicators,
    estimated_minutes: estimatedMinutes,
    authoring_source: values.get('authoring_source') ?? '',
  };
}

function parseObjectives(source: string, file: string): ParsedModuleObjective[] {
  const [header, ...body] = tableRowsUnderHeading(source, 'Objectives', file);
  if (
    header === undefined ||
    header[0] !== 'Code' ||
    header[1] !== 'Statement' ||
    header[2] !== 'Cognitive level' ||
    header[3] !== 'Order'
  ) {
    fail(file, 'Objectives table must start with | Code | Statement | Cognitive level | Order |');
  }
  const seen = new Set<string>();
  const objectives = body.map((row) => {
    if (row.length !== 4) fail(file, 'Objectives rows must have four cells');
    const [code, statement, cognitiveLevel, orderText] = row as [string, string, string, string];
    if (!/^TP-\d{2}$/.test(code)) fail(file, `objective code "${code}" must match TP-NN`);
    if (seen.has(code)) fail(file, `duplicate objective code "${code}"`);
    seen.add(code);
    const orderIndex = Number(orderText);
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      fail(file, `objective "${code}" has invalid order`);
    }
    if (statement.trim() === '') fail(file, `objective "${code}" has no statement`);
    if (!/^c[1-4]$/.test(cognitiveLevel)) {
      fail(file, `objective "${code}" has invalid cognitive level`);
    }
    return {
      code,
      statement,
      cognitive_level: cognitiveLevel as ParsedCognitiveLevel,
      order_index: orderIndex,
    };
  });
  if (objectives.length === 0) fail(file, 'Objectives table has no rows');
  return objectives;
}

function parseSimulationLinks(
  source: string,
  file: string,
  objectives: readonly ParsedModuleObjective[],
): ParsedModuleSimulationLink[] {
  const [header, ...body] = tableRowsUnderHeading(source, 'Simulation Links', file);
  if (
    header === undefined ||
    header[0] !== 'Simulation key' ||
    header[1] !== 'Objective' ||
    header[2] !== 'Order' ||
    header[3] !== 'Purpose'
  ) {
    fail(
      file,
      'Simulation Links table must start with | Simulation key | Objective | Order | Purpose |',
    );
  }
  const objectiveCodes = new Set(objectives.map((objective) => objective.code));
  return body.map((row) => {
    if (row.length !== 4) fail(file, 'Simulation Links rows must have four cells');
    const [simulationKey, objectiveCode, orderText, purpose] = row as [
      string,
      string,
      string,
      string,
    ];
    if (!/^[a-z0-9-]+$/.test(simulationKey)) {
      fail(file, `simulation key "${simulationKey}" is not a stable identifier`);
    }
    if (!objectiveCodes.has(objectiveCode)) {
      fail(file, `simulation "${simulationKey}" points at unknown objective "${objectiveCode}"`);
    }
    const orderIndex = Number(orderText);
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      fail(file, `simulation "${simulationKey}" has invalid order`);
    }
    if (purpose.trim() === '') fail(file, `simulation "${simulationKey}" has no purpose`);
    return {
      simulation_key: simulationKey,
      objective_code: objectiveCode,
      order_index: orderIndex,
      purpose,
    };
  });
}

function parseSections(source: string, file: string): ParsedModuleSection[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const sections: ParsedModuleSection[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = /^##\s+(.+?)\s+\{([a-z]+)\}\s*$/.exec((lines[index] ?? '').trim());
    if (match === null) continue;
    const heading = match[1]?.trim() ?? '';
    const contentType = match[2] ?? '';
    if (!(SECTION_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      fail(file, `section "${heading}" has unknown content type "${contentType}"`);
    }
    const bodyLines: string[] = [];
    let cursor = index + 1;
    while (cursor < lines.length && !/^#{1,2}\s/.test(lines[cursor] ?? '')) {
      bodyLines.push(lines[cursor] ?? '');
      cursor += 1;
    }
    const content = bodyLines.join('\n').trim();
    if (heading === '') fail(file, 'section heading must not be empty');
    if (content === '') fail(file, `section "${heading}" has an empty body`);
    sections.push({
      heading,
      content_type: contentType as SectionContentType,
      content_markdown: content,
      order_index: sections.length + 1,
    });
    index = cursor - 1;
  }
  if (sections.length === 0) fail(file, 'module has no content sections');
  return sections;
}

/** Parses one module file. Pure: the caller supplies the source text and the file label. */
export function parseModuleMarkdown(source: string, file = '<module>'): ParsedModuleContent {
  const normalized = source.replace(/\r\n?/g, '\n');
  const heading = /^#\s+(MOD-\d{2})\s+—\s+.+$/m.exec(normalized);
  if (heading === null) fail(file, 'first heading must be "# MOD-NN — <title>"');
  const moduleId = heading[1] ?? '';
  const metadata = parseMetadata(normalized, file);
  const objectives = parseObjectives(normalized, file);
  const simulationLinks = parseSimulationLinks(normalized, file, objectives);
  const sections = parseSections(normalized, file);
  return {
    source_file: file,
    module_id: moduleId,
    metadata,
    objectives,
    simulation_links: simulationLinks,
    sections,
  };
}

/** Reads and parses all `content/modules/MOD-*.md` files in filename order. */
export function readModuleContentFiles(): ParsedModuleContent[] {
  const directory = fileURLToPath(new URL('../../../content/modules/', import.meta.url));
  const files = readdirSync(directory)
    .filter((entry) => entry.endsWith('.md'))
    .sort();
  if (files.length !== 6) {
    throw new Error(`content/modules must contain six module files, found ${files.length}`);
  }
  const modules = files.map((entry) =>
    parseModuleMarkdown(readFileSync(join(directory, entry), 'utf8'), entry),
  );
  const orders = new Set<number>();
  const moduleIds = new Set<string>();
  const cpCodes = new Set<string>();
  for (const mod of modules) {
    if (orders.has(mod.metadata.order_index)) {
      throw new Error(`duplicate module order_index ${mod.metadata.order_index}`);
    }
    orders.add(mod.metadata.order_index);
    if (moduleIds.has(mod.module_id)) {
      throw new Error(`duplicate module_id ${mod.module_id}`);
    }
    moduleIds.add(mod.module_id);
    if (cpCodes.has(mod.metadata.cp_code)) {
      throw new Error(`duplicate cp_code ${mod.metadata.cp_code}`);
    }
    cpCodes.add(mod.metadata.cp_code);
  }
  for (let order = 1; order <= 6; order += 1) {
    if (!orders.has(order)) throw new Error(`missing module order_index ${order}`);
  }
  return modules;
}
