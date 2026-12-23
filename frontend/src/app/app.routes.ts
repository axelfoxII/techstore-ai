import type { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin-auth.guard';
import { AdminLayoutComponent } from './features/admin/admin-layout.component';
import { AdminCategoryListComponent } from './features/admin/categories/admin-category-list.component';
import { AdminLoginComponent } from './features/admin/login/admin-login.component';
import { AdminProductFormComponent } from './features/admin/products/admin-product-form.component';
import { AdminProductImagesComponent } from './features/admin/products/admin-product-images.component';
import { AdminProductListComponent } from './features/admin/products/admin-product-list.component';
import { ChatPageComponent } from './features/chat/chat-page.component';

export const routes: Routes = [
  {
    path: '',
    component: ChatPageComponent,
    title: 'TechStore AI — Asistente'
  },
  {
    path: 'admin/login',
    component: AdminLoginComponent,
    title: 'Acceso administrativo — TechStore AI'
  },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'products' },
      {
        path: 'products',
        component: AdminProductListComponent,
        title: 'Catálogo — Administración'
      },
      {
        path: 'categories',
        component: AdminCategoryListComponent,
        title: 'Categorías — Administración'
      },
      {
        path: 'products/new',
        component: AdminProductFormComponent,
        data: { mode: 'create' },
        title: 'Nuevo producto — Administración'
      },
      {
        path: 'products/:id/edit',
        component: AdminProductFormComponent,
        data: { mode: 'edit' },
        title: 'Editar producto — Administración'
      },
      {
        path: 'products/:id/images',
        component: AdminProductImagesComponent,
        title: 'Galería — Administración'
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
