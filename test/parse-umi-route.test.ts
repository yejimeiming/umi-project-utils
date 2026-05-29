import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  describe,
  expect,
  it,
} from 'vitest';
import { parseUmiRoute } from '../src/parse-umi-route';
import type { UmiRoute } from '../src/types';

const tmpDirName = 'umi-project-utils__test';

/**
 * Helper to create a temporary project directory with route.tsx fixture
 * 创建临时项目目录并放置 route.tsx fixture 的辅助函数
 */
function createTempProject(fixtureName: string): string {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), tmpDirName));
  const targetDir = path.join(tmpDir, 'src', '.umi', 'core');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(
    path.join(__dirname, 'fixtures', fixtureName),
    path.join(targetDir, 'route.tsx'),
  );
  return tmpDir;
}

describe('parseUmiRoute', () => {
  it('should parse umi-project route.tsx and merge routes with routeComponents', async () => {
    // Arrange: set up temp project with umi-project fixture
    // 准备：使用 umi-project fixture 搭建临时项目
    const cwd = createTempProject('umi__core__route-dynamic.tsx');

    // Act / 执行
    const routes = await parseUmiRoute({ cwd });

    // Assert: verify route count / 断言：验证路由数量
    expect(Object.keys(routes)).toHaveLength(10);

    // Assert: verify root route has component / 断言：验证根路由有 component
    expect(routes['1']).toMatchObject<UmiRoute>({
      path: '/',
      id: '1',
      component: '@/layout/index.tsx',
    });

    // Assert: verify nested route with name and parentId / 断言：验证嵌套路由包含 name 和 parentId
    expect(routes['2']).toMatchObject<UmiRoute>({
      name: 'Foo',
      path: '/foo',
      parentId: '1',
      id: '2',
      component: '@/pages/Foo/index.tsx',
    });

    // Assert: verify catch-all route / 断言：验证通配路由
    expect(routes['10']).toMatchObject<UmiRoute>({
      path: '/*',
      parentId: '1',
      id: '10',
      component: '@/pages/404.tsx',
    });
  });

  it('should throw when route.tsx does not contain `const routes = {...} as const`', async () => {
    // Arrange: create a temp project with malformed route.tsx
    // 准备：创建包含错误格式 route.tsx 的临时项目
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), tmpDirName));
    const targetDir = path.join(tmpDir, 'src', '.umi', 'core');
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, 'route.tsx'),
      'export async function getRoutes() { return { routes: {}, routeComponents: {} }; }',
    );

    // Act & Assert / 执行并断言
    await expect(parseUmiRoute({ cwd: tmpDir })).rejects.toThrow(
      'Failed to parse routes: cannot find `const routes = {...} as const`',
    );
  });

  it('should throw when route.tsx does not contain routeComponents block', async () => {
    // Arrange: create a temp project with missing routeComponents
    // 准备：创建缺少 routeComponents 的临时项目
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), tmpDirName));
    const targetDir = path.join(tmpDir, 'src', '.umi', 'core');
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, 'route.tsx'),
      `export async function getRoutes() {
        const routes = {"1":{"path":"/","id":"1"}} as const;
        return { routes };
      }`,
    );

    // Act & Assert / 执行并断言
    await expect(parseUmiRoute({ cwd: tmpDir })).rejects.toThrow(
      'Failed to parse routeComponents: cannot find `routeComponents: {...}`',
    );
  });
});
