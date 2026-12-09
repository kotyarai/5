import { test, expect } from '@playwright/test';

const tid = (page, id) => page.getByTestId(id);
const cardIn = (page, status) => tid(page, `cards-${status}`).getByTestId('card');
const cardByTitle = (page, status, title) =>
  cardIn(page, status).filter({ has: tid(page, 'card-title').getByText(title, { exact: true }) });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
});

async function openAddDialog(page) {
  await tid(page, 'add-card-btn').click();
  await expect(tid(page, 'card-dialog')).toBeVisible();
}

async function createCard(page, title, description = '', priority = 'medium') {
  await openAddDialog(page);
  await tid(page, 'card-title-input').fill(title);
  if (description) await tid(page, 'card-description-input').fill(description);
  await tid(page, 'card-priority-input').selectOption(priority);
  await tid(page, 'save-btn').click();
  await expect(tid(page, 'card-dialog')).not.toBeVisible();
}

test('Тест 1. Страница отображает три колонки', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Канбан-доска' })).toBeVisible();
  for (const id of ['column-todo', 'column-in-progress', 'column-done'])
    await expect(tid(page, id)).toBeVisible();
});

test('Тест 2. Пустая доска: счётчики 0, пустые состояния видны', async ({ page }) => {
  await page.reload();
  for (const status of ['todo', 'in-progress', 'done']) {
    await expect(tid(page, `empty-${status}`)).toBeVisible();
    await expect(tid(page, `count-${status}`)).toHaveText('0');
  }
  await expect(tid(page, 'card')).toHaveCount(0);
});

test('Тест 3. Создание карточки с заголовком, описанием и приоритетом', async ({ page }) => {
  await openAddDialog(page);
  await tid(page, 'card-title-input').fill('Написать тесты');
  await tid(page, 'card-description-input').fill('E2E');
  await tid(page, 'card-priority-input').selectOption('high');
  await tid(page, 'save-btn').click();
  await expect(tid(page, 'card-dialog')).not.toBeVisible();

  const card = cardIn(page, 'todo');
  await expect(card).toHaveCount(1);
  await expect(card.getByTestId('card-title')).toHaveText('Написать тесты');
  await expect(card.getByTestId('card-description')).toHaveText('E2E');
  await expect(card.getByTestId('card-priority')).toHaveText('Высокий');
  await expect(tid(page, 'count-todo')).toHaveText('1');
  await expect(tid(page, 'count-in-progress')).toHaveText('0');
  await expect(tid(page, 'count-done')).toHaveText('0');
});

test('Тест 4. Валидация: пустой заголовок не создаёт карточку', async ({ page }) => {
  await openAddDialog(page);
  await tid(page, 'card-title-input').fill('   ');
  await tid(page, 'card-description-input').fill('Описание без заголовка');
  await tid(page, 'save-btn').click();
  await expect(tid(page, 'card-error')).toBeVisible();
  await expect(tid(page, 'card-error')).toContainText('Заголовок обязателен');
  await expect(tid(page, 'card')).toHaveCount(0);
  await expect(tid(page, 'card-dialog')).toBeVisible();
});

test('Тест 5. Отмена не создаёт карточку', async ({ page }) => {
  await openAddDialog(page);
  await tid(page, 'card-title-input').fill('Черновик');
  await tid(page, 'cancel-btn').click();
  await expect(tid(page, 'card-dialog')).not.toBeVisible();
  await expect(tid(page, 'card')).toHaveCount(0);
  await openAddDialog(page);
  await expect(tid(page, 'card-title-input')).toHaveValue('');
});

test('Тест 6. Редактирование карточки', async ({ page }) => {
  await createCard(page, 'Старый заголовок', '', 'low');
  await cardIn(page, 'todo').getByTestId('edit-card').click();
  await expect(tid(page, 'card-dialog')).toBeVisible();
  await expect(tid(page, 'card-title-input')).toHaveValue('Старый заголовок');
  await tid(page, 'card-title-input').fill('Новый заголовок');
  await tid(page, 'card-priority-input').selectOption('high');
  await tid(page, 'save-btn').click();
  await expect(cardIn(page, 'todo')).toHaveCount(1);
  await expect(cardIn(page, 'todo').getByTestId('card-title')).toHaveText('Новый заголовок');
  await expect(cardIn(page, 'todo').getByTestId('card-priority')).toHaveText('Высокий');
});

test('Тест 7. Удаление карточки', async ({ page }) => {
  await createCard(page, 'Первая');
  await createCard(page, 'Вторая');
  await cardByTitle(page, 'todo', 'Первая').getByTestId('delete-card').click();
  await expect(cardIn(page, 'todo')).toHaveCount(1);
  await expect(cardIn(page, 'todo').getByTestId('card-title')).toHaveText(['Вторая']);
  await expect(tid(page, 'count-todo')).toHaveText('1');
});

test('Тест 8. Кнопка «Очистить всё»', async ({ page }) => {
  await createCard(page, 'Первая');
  await createCard(page, 'Вторая');
  await cardByTitle(page, 'todo', 'Первая').getByTestId('move-next').click();
  await tid(page, 'clear-all').click();
  await expect(tid(page, 'card')).toHaveCount(0);
  for (const status of ['todo', 'in-progress', 'done']) {
    await expect(tid(page, `count-${status}`)).toHaveText('0');
    await expect(tid(page, `empty-${status}`)).toBeVisible();
  }
});

test('Тест 9. Кнопка «→» двигает карточку вперёд', async ({ page }) => {
  await createCard(page, 'Задача');
  await cardByTitle(page, 'todo', 'Задача').getByTestId('move-next').click();
  await expect(cardIn(page, 'in-progress')).toHaveCount(1);
  await expect(cardIn(page, 'in-progress').getByTestId('card-title')).toHaveText('Задача');
  await expect(cardIn(page, 'todo')).toHaveCount(0);
  await expect(tid(page, 'count-todo')).toHaveText('0');
  await expect(tid(page, 'count-in-progress')).toHaveText('1');
  await expect(tid(page, 'count-done')).toHaveText('0');
});

test('Тест 10. Кнопка «←» двигает карточку назад', async ({ page }) => {
  await createCard(page, 'Задача');
  await cardByTitle(page, 'todo', 'Задача').getByTestId('move-next').click();
  await cardByTitle(page, 'in-progress', 'Задача').getByTestId('move-next').click();
  await cardByTitle(page, 'done', 'Задача').getByTestId('move-prev').click();
  await expect(cardIn(page, 'in-progress')).toHaveCount(1);
  await expect(cardIn(page, 'in-progress').getByTestId('card-title')).toHaveText('Задача');
  await expect(tid(page, 'count-in-progress')).toHaveText('1');
  await expect(tid(page, 'count-done')).toHaveText('0');
});

test('Тест 11. На границах колонок кнопки перемещения скрыты', async ({ page }) => {
  await createCard(page, 'Задача');
  let card = cardByTitle(page, 'todo', 'Задача');
  await expect(card.getByTestId('move-prev')).toHaveCount(0);
  await expect(card.getByTestId('move-next')).toHaveCount(1);
  await card.getByTestId('move-next').click();

  card = cardByTitle(page, 'in-progress', 'Задача');
  await expect(card.getByTestId('move-prev')).toHaveCount(1);
  await expect(card.getByTestId('move-next')).toHaveCount(1);
  await card.getByTestId('move-next').click();

  card = cardByTitle(page, 'done', 'Задача');
  await expect(card.getByTestId('move-next')).toHaveCount(0);
  await expect(card.getByTestId('move-prev')).toHaveCount(1);
});

test('Тест 12. Поиск по заголовку и описанию', async ({ page }) => {
  await createCard(page, 'Купить хлеб', 'Продукты');
  await createCard(page, 'Написать отчёт', 'Для работы');
  await createCard(page, 'Позвонить маме');
  const search = tid(page, 'search');

  await search.fill('хлеб');
  await expect(cardIn(page, 'todo')).toHaveCount(1);
  await expect(cardIn(page, 'todo').getByTestId('card-title')).toHaveText(['Купить хлеб']);

  await search.fill('');
  await search.fill('работы');
  await expect(cardIn(page, 'todo')).toHaveCount(1);
  await expect(cardIn(page, 'todo').getByTestId('card-title')).toHaveText(['Написать отчёт']);

  await search.fill('');
  await expect(cardIn(page, 'todo')).toHaveCount(3);
});

test('Тест 13. Фильтр по приоритету', async ({ page }) => {
  await createCard(page, 'Высокий приоритет', '', 'high');
  await createCard(page, 'Средний приоритет', '', 'medium');
  await createCard(page, 'Низкий приоритет', '', 'low');
  await tid(page, 'filter-priority').selectOption('high');
  await expect(cardIn(page, 'todo')).toHaveCount(1);
  await expect(cardIn(page, 'todo').getByTestId('card-priority')).toHaveText('Высокий');
  await tid(page, 'filter-priority').selectOption('');
  await expect(cardIn(page, 'todo')).toHaveCount(3);
});
