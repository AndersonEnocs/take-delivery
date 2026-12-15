import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { CatalogApiResponse, CatalogStockItem } from '../models/delivery.models';
import { DeliveryService } from './delivery.service';

describe('DeliveryService', () => {
  let service: DeliveryService;
  let httpTesting: HttpTestingController;

  const catalogItem: CatalogStockItem = {
    id: 'stock-1',
    quantity: 5,
    reserved: 2,
    lastRestock: '2026-11-13T16:11:19.455Z',
    lowStockAlert: false,
    product: {
      id: 'product-1',
      name: 'Aceite comestible',
      barcode: '7591002000745',
      priceUsd: 7.26,
      saleType: 'UNIT',
      measurementUnit: 'UNIT',
    },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DeliveryService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DeliveryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('filters catalog entries with no unreserved stock', () => {
    let loaded: CatalogStockItem[] = [];
    service.loadCatalog().subscribe((items) => (loaded = items));

    const request = httpTesting.expectOne(
      `${environment.apiBaseUrl}/delivery-order/public/catalog/${environment.branchId}`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      statusCode: 200,
      message: 'ok',
      data: [catalogItem, { ...catalogItem, id: 'stock-empty', quantity: 2, reserved: 2 }],
    } satisfies CatalogApiResponse);

    expect(loaded).toEqual([catalogItem]);
    expect(service.getAvailableStock(catalogItem)).toBe(3);
  });

  it('does not allow cart quantity to exceed available stock', () => {
    service.addToCart(catalogItem);
    service.addToCart(catalogItem);
    service.addToCart(catalogItem);
    service.addToCart(catalogItem);

    expect(service.getItemQuantity(catalogItem.product.id)).toBe(3);
    expect(service.totalItemsCount()).toBe(3);

    service.updateQuantity(catalogItem.product.id, -3);
    expect(service.getItemQuantity(catalogItem.product.id)).toBe(0);
    expect(service.cartItems()).toHaveLength(0);
  });
});
