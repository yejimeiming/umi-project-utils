import fs from 'fs';
import path from 'path';
import type {
  ParseUmiRouteOptions,
  UmiRoute,
} from './types';

/**
 * Parse Umi generated route.tsx file, extract routes and routeComponents, then merge them.
 * 解析 Umi 生成的 route.tsx 文件，提取 routes 和 routeComponents，然后合并。
 *
 * Example route.tsx structure / 示例 route.tsx 结构:
 * ```tsx
 * export async function getRoutes() {
 *   const routes = {"1":{"path":"/","id":"1"}} as const;
 *   return {
 *     routes,
 *     routeComponents: {
 *       '1': React.lazy(() => import('@/layout/index.tsx')),
 *     },
 *   };
 * }
 * ```
 */
export async function parseUmiRoute(options: ParseUmiRouteOptions): Promise<Record<string, UmiRoute>> {
  const { cwd = process.cwd() } = options;
  let filePath = path.join(cwd, 'src/.umi/core/route.tsx');
  if (!fs.existsSync(filePath)) {
    filePath = path.join(cwd, 'src/.umi-production/core/route.tsx');
  }
  const code = fs.readFileSync(filePath, 'utf-8');

  // 1. Parse `const routes = {...} as const;` / 解析 routes 常量
  const routes = parseRoutes(code);

  // 2. Parse `routeComponents: { ... }` / 解析 routeComponents 映射
  const routeComponents = parseRouteComponents(code);

  // 3. Merge routeComponents into routes / 将 routeComponents 合并到 routes
  for (const [id, component] of Object.entries(routeComponents)) {
    if (routes[id]) {
      routes[id].component = component;
    }
  }

  return routes;
}

/**
 * Extract the JSON object from `const routes = {...} as const;`
 * 从 `const routes = {...} as const;` 中提取 JSON 对象
 */
function parseRoutes(code: string): Record<string, UmiRoute> {
  const match = code.match(/const\s+routes\s*=\s*(\{[\s\S]*?\})\s*as\s+const/);
  if (!match) {
    throw new Error('Failed to parse routes: cannot find `const routes = {...} as const`');
  }

  return JSON.parse(match[1]);
}

/**
 * Extract route ID -> import path mapping from `routeComponents: { ... }`
 * 从 `routeComponents: { ... }` 中提取路由 ID -> 导入路径的映射
 *
 * Each entry looks like / 每条记录格式如下:
 * `'1': React.lazy(() => import(/* webpackChunkName: "xxx" *\/'@/layout/index.tsx')),
 */
function parseRouteComponents(code: string): Record<string, string> {
  const components: Record<string, string> = {};

  // Match the routeComponents block / 匹配 routeComponents 代码块
  const blockMatch = code.match(/routeComponents:\s*\{([\s\S]*?)\n\}/);
  if (!blockMatch) {
    throw new Error(
      'Failed to parse routeComponents: cannot find `routeComponents: {...}`',
    );
  }

  const block = blockMatch[1];

  // Match each entry: 'ID': React.lazy(() => import('PATH')) / 匹配每条记录
  // With the `g` flag, RegExp maintains an internal `lastIndex` that advances
  // after each successful match. Each .exec() call resumes from `lastIndex`,
  // so the while loop progressively consumes all matches until null is returned.
  // 带 `g` 标志时，RegExp 内部维护 `lastIndex`，每次匹配成功后自动推进。
  // 每次 .exec() 调用从 `lastIndex` 处继续，while 循环逐个消费所有匹配，直到返回 null。
  const entryRegex =
    /['"](\d+)['"]\s*:\s*React\.lazy\(\s*\(\)\s*=>\s*import\s*\([^)]*['"]([^'"]+)['"]\s*\)\s*\)/g;

  let entryMatch: RegExpExecArray | null;
  while ((entryMatch = entryRegex.exec(block)) !== null) {
    const id = entryMatch[1];
    const importPath = entryMatch[2];
    components[id] = importPath;
  }

  return components;
}
