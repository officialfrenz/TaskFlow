// TaskFlow E2E Tests — Phase 7: Automated Testing
// Critical user flows: Auth, Project Management, Real-time updates

import { test, expect } from '@playwright/test';

test.describe('Auth Flow', () => {
  test('user can register, login, and access dashboard', async ({ page }) => {
    // Navigate to login
    await page.goto('/login');

    // Click register link
    await page.click('text=Register');

    // Fill registration form
    await page.fill('input[placeholder="Full name"]', 'E2E Test User');
    await page.fill('input[type="email"]', 'e2e@testflow.local');
    await page.fill('input[type="password"]', 'e2epass123');

    // Submit registration
    await page.click('button:has-text("Create account")');

    // Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard');
    await expect(page.locator('h1')).toContainText('Welcome to TaskFlow');

    // Logout
    await page.click('button:has-text("Sign out")');
    await expect(page).toHaveURL('/login');
  });

  test('login with valid credentials', async ({ page }) => {
    // Register first
    await page.goto('/register');
    await page.fill('input[placeholder="Full name"]', 'Login User');
    await page.fill('input[type="email"]', 'login@testflow.local');
    await page.fill('input[type="password"]', 'loginpass123');
    await page.click('button:has-text("Create account")');
    await page.click('button:has-text("Sign out")');

    // Login
    await page.fill('input[type="email"]', 'login@testflow.local');
    await page.fill('input[type="password"]', 'loginpass123');
    await page.click('button:has-text("Sign in")');

    await expect(page).toHaveURL('/dashboard');
  });

  test('rejects invalid login credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'nonexistent@testflow.local');
    await page.fill('input[type="password"]', 'wrongpass');
    await page.click('button:has-text("Sign in")');

    // Should show error
    await expect(page.locator('.error, [style*="color"]')).toContainText('Invalid');
  });
});

test.describe('Project Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('input[type="email"]', 'proj@testflow.local');
    await page.fill('input[type="password"]', 'projpass123');
    await page.click('button:has-text("Sign in")');
    await expect(page).toHaveURL('/dashboard');
  });

  test('user can create a project and view it', async ({ page }) => {
    await page.click('text=View all projects');
    await expect(page).toHaveURL('/projects');

    await page.fill('input[placeholder="Project name"]', 'E2E Project');
    await page.fill('input[placeholder="Description (optional)"]', 'Created via E2E test');
    await page.click('button:has-text("Create project")');

    await expect(page.locator('text=E2E Project')).toBeVisible();
    await expect(page.locator('text=Created via E2E test')).toBeVisible();
  });

  test('user can open a project and manage tasks', async ({ page }) => {
    // First create a project
    await page.click('text=View all projects');
    await page.fill('input[placeholder="Project name"]', 'Task Project');
    await page.click('button:has-text("Create project")');
    await expect(page.locator('text=Task Project')).toBeVisible();

    // Open the project
    await page.click('text=Task Project');
    await expect(page.locator('h1')).toContainText('Task Project');

    // Add a task
    await page.fill('input[placeholder="Task title"]', 'E2E Task');
    await page.click('button:has-text("Add task")');

    // Verify task appears in To Do column
    await expect(page.locator('text=E2E Task')).toBeVisible();
    await expect(page.locator('text=To Do')).toBeVisible();

    // Mark task as done
    await page.click('button:has-text("Done")', { force: true });
    await expect(page.locator('text=Done')).toBeVisible();
  });
});
