import { expect, test } from '@playwright/test';

test('allows a customer to reserve products from the catalog', async ({ page }) => {
  const catalogUrl = '**/delivery-order/public/catalog/*';
  const orderUrl = '**/delivery-order/public';
  const product = {
    id: 'stock-1',
    quantity: 9,
    reserved: 1,
    lastRestock: '2026-11-13T16:11:19.455Z',
    lowStockAlert: false,
    product: {
      id: 'product-1',
      name: 'Aceite comestible',
      barcode: '7591002000745',
      priceUsd: 7.26,
      saleType: 'UNIT',
      measurementUnit: 'UNIT',
      imageUrl: 'assets/brand/take-market-logo.jpg',
    },
  };
  const productWithoutImage = {
    id: 'stock-2',
    quantity: 2,
    reserved: 0,
    lastRestock: '2026-11-13T16:11:19.455Z',
    lowStockAlert: false,
    product: {
      id: 'product-2',
      name: 'Producto sin imagen',
      barcode: '1234567890123',
      priceUsd: 1.25,
      saleType: 'UNIT',
      measurementUnit: 'UNIT',
    },
  };

  await page.route(catalogUrl, (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ statusCode: 200, message: 'ok', data: [product, productWithoutImage] }),
    }),
  );
  await page.route(orderUrl, (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 201,
        message: 'Pedido a domicilio registrado exitosamente',
        data: {
          id: 'order-1',
          companyId: 'company-1',
          branchId: '6a0a0dbe9c405f17c2f26a2a',
          customerCedula: 26307415,
          customerName: 'María Pérez',
          customerPhone: '+584121234567',
          deliveryAddress: 'Av. Principal, Piso 3',
          locationUrl: '',
          notes: '',
          items: [
            {
              productId: 'product-1',
              name: 'Aceite comestible',
              barcode: '7591002000745',
              quantity: 1,
              unit: 'UNIT',
              unitPriceUsd: 7.26,
              unitPriceVes: 7000,
              subtotalUsd: 7.26,
              subtotalVes: 7000,
            },
          ],
          totalUsd: 7.26,
          totalVes: 7000,
          status: 'PENDING',
          confirmedAt: null,
          deliveredAt: null,
        },
      }),
    }),
  );

  const catalogRequest = page.waitForRequest((request) => request.url().includes('/delivery-order/public/catalog/'));
  await page.goto('/');
  expect((await catalogRequest).url()).toContain('http://localhost:3200');
  await expect(page.locator('.brand-logo')).toBeVisible();
  await expect(page.locator('.hero-image')).toHaveJSProperty('naturalWidth', 768);
  await expect(page.locator('.hero-location-tag')).toHaveAttribute('href', 'https://maps.app.goo.gl/VFyrPwdYhDcQ79MT9');
  await expect(page.locator('.hero-location-tag')).toHaveAttribute('target', '_blank');
  await page.locator('.branch-showcase').scrollIntoViewIfNeeded();
  await expect(page.locator('.branch-map-link')).toHaveAttribute('href', 'https://maps.app.goo.gl/VFyrPwdYhDcQ79MT9');
  await expect(page.locator('.branch-photo-main img')).toHaveJSProperty('naturalWidth', 1365);
  await expect(page.locator('.branch-photo-detail img')).toHaveJSProperty('naturalWidth', 1365);
  await page.getByRole('button', { name: 'Ampliar foto: Nuestra tienda en Miranda' }).click();
  await expect(page.getByRole('heading', { name: 'Nuestra tienda · Miranda' })).toBeVisible();
  await expect(page.locator('.viewer-image')).toHaveJSProperty('naturalWidth', 1365);
  await page.getByRole('button', { name: 'Cerrar imagen ampliada' }).click();
  await expect(page.getByRole('heading', { name: 'Nuestra tienda · Miranda' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Encuentra tus favoritos' })).toBeVisible();
  await expect(page.getByText('8 disponibles')).toBeVisible();
  await expect(
    page.locator('.product-card').filter({ hasText: 'Aceite comestible' }).locator('.product-image'),
  ).toHaveJSProperty('naturalWidth', 688);
  await expect(
    page.locator('.product-card').filter({ hasText: 'Aceite comestible' }).locator('.product-image-shell'),
  ).toHaveClass(/image-loaded/);
  await expect(
    page.locator('.product-card').filter({ hasText: 'Producto sin imagen' }).locator('.product-image-fallback'),
  ).toBeVisible();

  await page
    .locator('.product-card')
    .filter({ hasText: 'Aceite comestible' })
    .getByRole('button', { name: 'Agregar al carrito' })
    .click();
  await page.getByRole('button', { name: /Ir al carrito/ }).click();
  await page.locator('ion-input[name="cedula"] input').fill('26307415');
  await page.locator('ion-input[name="customerName"] input').fill('María Pérez');
  await page.locator('ion-input[name="phone"] input').fill('+584121234567');
  await page.locator('ion-textarea[name="deliveryAddress"] textarea').fill('Av. Principal, Piso 3');

  const createRequest = page.waitForRequest(
    (request) => request.url().includes('/delivery-order/public') && request.method() === 'POST',
  );
  await page.getByRole('button', { name: /Confirmar y reservar/ }).click();
  expect((await createRequest).postDataJSON()).toMatchObject({
    branchId: '6a0a0dbe9c405f17c2f26a2a',
    cedula: 26307415,
    items: [{ productId: 'product-1', quantity: 1, unit: 'UNIT' }],
  });

  await expect(page.getByRole('heading', { name: '¡Pedido recibido!' })).toBeVisible();
  await expect(page.getByText('Pedido #order-1')).toBeVisible();
  await expect(page.getByText('Pendiente de confirmación')).toBeVisible();
  await expect(page.locator('.order-confirmation-card')).toContainText('$7.26');
  await expect(page.locator('.order-confirmation-card')).toContainText('Bs. 7,000.00');
});
