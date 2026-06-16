import { baseParse, NodeTypes, type ElementNode, type RootNode, type TemplateChildNode } from '@vue/compiler-dom';
import { parse as parseSfc } from '@vue/compiler-sfc';
import path from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { ensureIdeTraceOpenServer, type IdeTraceOpenServerOptions } from './open-server-daemon.js';

export interface IdeTraceVueOptions {
  enabled?: boolean;
  include?: RegExp | ((file: string) => boolean);
  exclude?: RegExp | ((file: string) => boolean);
  attributePrefix?: string;
  openServer?: boolean | IdeTraceOpenServerOptions;
}

interface AnnotationOptions {
  attributePrefix?: string;
}

interface Insertion {
  offset: number;
  value: string;
}

const DEFAULT_ATTRIBUTE_PREFIX = 'data-ide-trace';

export function ideTraceVue(options: IdeTraceVueOptions = {}): Plugin {
  let config: ResolvedConfig | undefined;

  return {
    name: 'chrome-ide-trace-vue',
    enforce: 'pre',
    apply: 'serve',
    configResolved(resolvedConfig) {
      config = resolvedConfig;
    },
    async configureServer(server) {
      const openServerOptions = resolveIdeTraceOpenServerOptions(options);
      if (!openServerOptions) return;

      try {
        const result = await ensureIdeTraceOpenServer(openServerOptions);
        server.config.logger.info(`IDE Trace opener ${result.started ? 'started' : 'ready'} at ${result.url}`);
      } catch (error) {
        server.config.logger.warn(`IDE Trace opener could not start: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
    transform(code, id) {
      if (options.enabled === false) return null;

      const file = stripViteQuery(id);
      if (!file.endsWith('.vue')) return null;
      if (!matches(options.include, file, true)) return null;
      if (matches(options.exclude, file, false)) return null;

      const normalizedFile = normalizeFilePath(path.isAbsolute(file) ? file : path.resolve(config?.root ?? process.cwd(), file));
      const annotated = annotateVueSfc(code, normalizedFile, options);

      if (annotated === code) return null;
      return {
        code: annotated,
        map: null
      };
    }
  };
}

export function annotateVueSfc(source: string, file: string, options: AnnotationOptions = {}): string {
  const attributePrefix = options.attributePrefix ?? DEFAULT_ATTRIBUTE_PREFIX;
  const fileAttribute = `${attributePrefix}-file`;
  const lineAttribute = `${attributePrefix}-line`;
  const columnAttribute = `${attributePrefix}-column`;

  const { descriptor } = parseSfc(source, { filename: file });
  const template = descriptor.template;
  if (!template) return source;

  const ast = baseParse(template.content, {
    comments: true
  });

  const insertions: Insertion[] = [];

  visitTemplate(ast, (node) => {
    if (!shouldAnnotateElement(node, fileAttribute)) return;

    const line = template.loc.start.line + node.loc.start.line - 1;
    const column = node.loc.start.line === 1
      ? template.loc.start.column + node.loc.start.column - 1
      : node.loc.start.column;
    const insertOffset = template.loc.start.offset + node.loc.start.offset + 1 + node.tag.length;
    const attrs = [
      attr(fileAttribute, file),
      attr(lineAttribute, String(line)),
      attr(columnAttribute, String(column))
    ].join(' ');

    insertions.push({
      offset: insertOffset,
      value: ` ${attrs}`
    });
  });

  if (insertions.length === 0) return source;
  return applyInsertions(source, insertions);
}

function visitTemplate(ast: RootNode, onElement: (node: ElementNode) => void): void {
  const visit = (node: TemplateChildNode): void => {
    if (node.type !== NodeTypes.ELEMENT) return;
    onElement(node);
    for (const child of node.children) {
      visit(child);
    }
  };

  for (const child of ast.children) {
    visit(child);
  }
}

function shouldAnnotateElement(node: ElementNode, fileAttribute: string): boolean {
  if (node.tag === 'template' || node.tag === 'slot') return false;
  return !node.props.some((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === fileAttribute);
}

function applyInsertions(source: string, insertions: Insertion[]): string {
  let next = source;
  const sorted = [...insertions].sort((a, b) => b.offset - a.offset);

  for (const insertion of sorted) {
    next = `${next.slice(0, insertion.offset)}${insertion.value}${next.slice(insertion.offset)}`;
  }

  return next;
}

function attr(name: string, value: string): string {
  return `${name}="${escapeHtmlAttribute(value)}"`;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function stripViteQuery(id: string): string {
  return id.split('?', 1)[0];
}

function normalizeFilePath(file: string): string {
  return file.split(path.sep).join('/');
}

function matches(matcher: RegExp | ((file: string) => boolean) | undefined, file: string, defaultValue: boolean): boolean {
  if (!matcher) return defaultValue;
  if (matcher instanceof RegExp) return matcher.test(file);
  return matcher(file);
}

export function resolveIdeTraceOpenServerOptions(options: IdeTraceVueOptions): IdeTraceOpenServerOptions | null {
  if (options.enabled === false || options.openServer === false) return null;
  if (typeof options.openServer === 'object' && options.openServer.enabled === false) return null;
  if (options.openServer === true || options.openServer === undefined) return {};
  return options.openServer;
}

export default ideTraceVue;
