import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonModal,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSpinner,
  IonTextarea,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  bagHandleOutline,
  barcodeOutline,
  checkmarkCircleOutline,
  closeOutline,
  flashOutline,
  locationOutline,
  navigateOutline,
  receiptOutline,
  removeOutline,
  shieldCheckmarkOutline,
  sparklesOutline,
  storefrontOutline,
  trashOutline,
} from 'ionicons/icons';
import { finalize } from 'rxjs';

import { environment } from '../../environments/environment';
import { CatalogStockItem, CreateDeliveryOrderPayload } from '../models/delivery.models';
import { DeliveryService } from '../services/delivery.service';

type CatalogFilter = 'ALL' | 'OILS_PANTRY' | 'DRINKS' | 'FRESH';

interface StoreGalleryImage {
  src: string;
  alt: string;
  title: string;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonModal,
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonSpinner,
    IonTextarea,
    IonToolbar,
  ],
})
export class HomePage implements OnInit {
  readonly delivery = inject(DeliveryService);
  private readonly toastCtrl = inject(ToastController);
  private readonly failedProductImages = signal<ReadonlySet<string>>(new Set());
  private readonly loadedProductImages = signal<ReadonlySet<string>>(new Set());

  readonly storeName = environment.storeName;
  readonly branchName = environment.branchName;
  readonly branchAddress = environment.branchAddress;
  readonly branchLocationUrl = environment.branchLocationUrl;

  readonly searchTerm = signal('');
  readonly selectedFilter = signal<CatalogFilter>('ALL');
  readonly isCartOpen = signal(false);
  readonly isSubmitting = signal(false);
  readonly locatingGps = signal(false);
  readonly selectedStoreImage = signal<StoreGalleryImage | null>(null);

  cedula = '';
  customerName = '';
  phone = '+58';
  deliveryAddress = '';
  locationUrl = '';
  notes = '';

  readonly filteredCatalog = computed<CatalogStockItem[]>(() => {
    const query = this.normalize(this.searchTerm().trim());
    const filter = this.selectedFilter();

    return this.delivery.catalog().filter((item) => {
      const name = this.normalize(item.product.name);
      const barcode = this.normalize(item.product.barcode || '');
      if (query && !name.includes(query) && !barcode.includes(query)) return false;
      if (filter === 'ALL') return true;

      const terms =
        filter === 'OILS_PANTRY'
          ? ['aceite', 'arroz', 'aceituna', 'adobo', 'almendra', 'harina', 'pasta', 'azucar', 'sal']
          : filter === 'DRINKS'
            ? ['agua', 'coca', 'refresco', 'jugo', 'bebida', 'malta', 'leche']
            : ['huevo', 'aguacate', 'tomate', 'queso', 'pollo', 'carne', 'fruta', 'vegetal'];

      return terms.some((term) => name.includes(term));
    });
  });

  constructor() {
    addIcons({
      addOutline,
      bagHandleOutline,
      barcodeOutline,
      checkmarkCircleOutline,
      closeOutline,
      flashOutline,
      locationOutline,
      navigateOutline,
      receiptOutline,
      removeOutline,
      shieldCheckmarkOutline,
      sparklesOutline,
      storefrontOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    this.loadCatalog();
  }

  loadCatalog(): void {
    this.delivery.loadCatalog().subscribe({
      error: () => void this.showToast(this.delivery.catalogError() ?? 'No se pudo cargar el catálogo.', 'danger'),
    });
  }

  handleRefresh(event: CustomEvent): void {
    this.delivery
      .loadCatalog()
      .pipe(finalize(() => (event.target as HTMLIonRefresherElement).complete()))
      .subscribe({
        error: () =>
          void this.showToast(this.delivery.catalogError() ?? 'No se pudo actualizar el catálogo.', 'danger'),
      });
  }

  scrollToCatalog(): void {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  openStoreImage(image: StoreGalleryImage): void {
    this.selectedStoreImage.set(image);
  }

  closeStoreImage(): void {
    this.selectedStoreImage.set(null);
  }

  getProductImageUrl(item: CatalogStockItem): string | null {
    const imageUrl = item.product.imageUrl?.trim();
    return imageUrl && !this.failedProductImages().has(item.product.id) ? imageUrl : null;
  }

  isProductImageLoaded(productId: string): boolean {
    return this.loadedProductImages().has(productId);
  }

  handleProductImageLoaded(productId: string): void {
    const loadedImages = new Set(this.loadedProductImages());
    loadedImages.add(productId);
    this.loadedProductImages.set(loadedImages);
  }

  handleProductImageError(productId: string): void {
    const failedImages = new Set(this.failedProductImages());
    failedImages.add(productId);
    this.failedProductImages.set(failedImages);
  }

  async captureLocation(): Promise<void> {
    if (!navigator.geolocation) {
      await this.showToast('Este navegador no permite obtener la ubicación GPS.', 'warning');
      return;
    }

    this.locatingGps.set(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        this.locationUrl = `https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
        this.locatingGps.set(false);
        void this.showToast('Ubicación GPS capturada correctamente.', 'success');
      },
      () => {
        this.locatingGps.set(false);
        void this.showToast('No se pudo obtener el GPS. Puedes pegar un enlace de Google Maps.', 'warning');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  async confirmOrder(): Promise<void> {
    const items = this.delivery.cartItems();
    if (!items.length) {
      await this.showToast('Agrega al menos un producto al pedido.', 'warning');
      return;
    }

    const cedulaDigits = this.cedula.replace(/\D/g, '');
    const cedulaNumber = Number(cedulaDigits);
    if (
      !cedulaDigits ||
      !Number.isSafeInteger(cedulaNumber) ||
      !this.customerName.trim() ||
      !this.phone.trim() ||
      !this.deliveryAddress.trim()
    ) {
      await this.showToast('Completa una cédula válida, nombre, teléfono y dirección de entrega.', 'warning');
      return;
    }

    const payload: CreateDeliveryOrderPayload = {
      branchId: environment.branchId,
      cedula: cedulaNumber,
      name: this.customerName.trim(),
      phone: this.phone.trim(),
      deliveryAddress: this.deliveryAddress.trim(),
      locationUrl: this.locationUrl.trim(),
      notes: this.notes.trim(),
      items: items.map(({ productId, quantity, unit }) => ({ productId, quantity, unit })),
    };

    this.isSubmitting.set(true);
    this.delivery.submitOrder(payload).subscribe({
      next: async (response) => {
        this.isSubmitting.set(false);
        this.isCartOpen.set(false);
        await this.showToast(response.message || 'Pedido enviado con éxito.', 'success');
      },
      error: async (error: unknown) => {
        this.isSubmitting.set(false);
        const message =
          error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
            ? error.error.message
            : 'No se pudo registrar el pedido. Revisa tu conexión e inténtalo nuevamente.';
        await this.showToast(message, 'danger');
      },
    });
  }

  getStatusLabel(status: string): string {
    return status === 'PENDING' ? 'Pendiente de confirmación' : status;
  }

  private normalize(value: string): string {
    return value
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private async showToast(message: string, color: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
