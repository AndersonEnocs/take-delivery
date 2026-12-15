import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { EMPTY, map, Observable, tap, catchError, finalize } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  CartItem,
  CatalogApiResponse,
  CatalogStockItem,
  CreateDeliveryOrderPayload,
  CreateDeliveryOrderResponse,
} from '../models/delivery.models';

@Injectable({ providedIn: 'root' })
export class DeliveryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _catalog = signal<CatalogStockItem[]>([]);
  private readonly _loadingCatalog = signal(false);
  private readonly _catalogError = signal<string | null>(null);
  private readonly _cart = signal<Map<string, CartItem>>(new Map());
  private readonly _lastOrder = signal<CreateDeliveryOrderResponse['data'] | null>(null);

  readonly catalog = this._catalog.asReadonly();
  readonly loadingCatalog = this._loadingCatalog.asReadonly();
  readonly catalogError = this._catalogError.asReadonly();
  readonly lastOrder = this._lastOrder.asReadonly();

  readonly cartItems = computed<CartItem[]>(() => Array.from(this._cart().values()));
  readonly totalItemsCount = computed(() => this.cartItems().reduce((total, item) => total + item.quantity, 0));
  readonly subtotalUsd = computed(() =>
    Number(
      this.cartItems()
        .reduce((total, item) => total + item.priceUsd * item.quantity, 0)
        .toFixed(2),
    ),
  );
  readonly subtotalVes = computed<number | null>(() => {
    const items = this.cartItems();
    if (!items.length) return null;

    let subtotal = 0;
    for (const item of items) {
      if (typeof item.priceVes !== 'number' || !Number.isFinite(item.priceVes)) return null;
      subtotal += item.priceVes * item.quantity;
    }

    return Number(subtotal.toFixed(2));
  });

  getAvailableStock(item: CatalogStockItem): number {
    return Math.max(0, (item.quantity ?? 0) - (item.reserved ?? 0));
  }

  loadCatalog(branchId: string = environment.branchId): Observable<CatalogStockItem[]> {
    this._loadingCatalog.set(true);
    this._catalogError.set(null);

    return this.http
      .get<CatalogApiResponse>(`${this.baseUrl}/delivery-order/public/catalog/${encodeURIComponent(branchId)}`)
      .pipe(
        map((response) =>
          (response.data ?? []).filter((entry) => Boolean(entry.product) && this.getAvailableStock(entry) > 0),
        ),
        tap((items) => this._catalog.set(items)),
        tap({
          error: () => this._catalogError.set('No se pudo cargar el catálogo en este momento.'),
        }),
        finalize(() => this._loadingCatalog.set(false)),
      );
  }

  addToCart(stockItem: CatalogStockItem): void {
    const available = this.getAvailableStock(stockItem);
    if (available <= 0) return;

    const currentMap = new Map(this._cart());
    const existing = currentMap.get(stockItem.product.id);

    if (existing) {
      if (existing.quantity >= available) return;
      currentMap.set(stockItem.product.id, {
        ...existing,
        quantity: existing.quantity + 1,
        maxAvailable: available,
      });
    } else {
      currentMap.set(stockItem.product.id, {
        stockItemId: stockItem.id,
        productId: stockItem.product.id,
        name: stockItem.product.name,
        barcode: stockItem.product.barcode,
        priceUsd: stockItem.product.priceUsd,
        priceVes: stockItem.product.priceVes,
        unit: stockItem.product.measurementUnit || stockItem.product.saleType || 'UNIT',
        quantity: 1,
        maxAvailable: available,
      });
    }

    this._cart.set(currentMap);
  }

  updateQuantity(productId: string, delta: number): void {
    if (!Number.isInteger(delta) || delta === 0) return;

    const currentMap = new Map(this._cart());
    const existing = currentMap.get(productId);
    if (!existing) return;

    const nextQuantity = existing.quantity + delta;
    if (nextQuantity <= 0) {
      currentMap.delete(productId);
    } else if (nextQuantity <= existing.maxAvailable) {
      currentMap.set(productId, { ...existing, quantity: nextQuantity });
    }

    this._cart.set(currentMap);
  }

  getItemQuantity(productId: string): number {
    return this._cart().get(productId)?.quantity ?? 0;
  }

  clearCart(): void {
    this._cart.set(new Map());
  }

  submitOrder(payload: CreateDeliveryOrderPayload): Observable<CreateDeliveryOrderResponse> {
    return this.http.post<CreateDeliveryOrderResponse>(`${this.baseUrl}/delivery-order/public`, payload).pipe(
      tap((response) => {
        if (!response.data) return;

        this._lastOrder.set(response.data);
        this.clearCart();
        this.loadCatalog(payload.branchId)
          .pipe(catchError(() => EMPTY))
          .subscribe();
      }),
    );
  }
}
