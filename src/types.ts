export interface ParseUmiRouteOptions {
  cwd?: string;
}

/**
 * umi 运行时文件 src/.umi/core/route.tsx 解析后的数据
 */
export interface UmiRoute {
  path: string;
  id: string;
  name?: string;
  parentId?: string;
  /** Import path extracted from React.lazy(() => import('...')) | 从 React.lazy(() => import('...')) 中提取的导入路径 */
  component?: string;
}
