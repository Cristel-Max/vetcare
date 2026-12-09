import { Component, OnInit, inject } from '@angular/core';
import { displayPhone, validEmail, validHttpsLink, validPhone } from '../../utils/form-validation';
import { ActionFeedbackService } from '../../services/action-feedback.service';
import { switchMap } from 'rxjs';
import { SiteContent, SiteContentState } from '../../models/site-content.models';
import { ApiError } from '../../services/api-error';
import { SiteContentService } from '../../services/site-content.service';

type ImageArea = 'logo' | 'hero' | 'service' | 'specialist' | 'gallery';
type ServiceList = 'includes' | 'choices';
type FieldRule = 'required' | 'slug' | 'email' | 'phone' | 'link';
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

@Component({
  selector: 'vc-site-editor',
  styleUrls: ['./site-editor.component.css'],
  template: `
    <section class="cms-page" *ngIf="draft; else loadingState">
      <header class="cms-heading" *ngIf="!previewMode">
        <div>
          <div class="eyebrow">ADMINISTRACIÓN · CONTENIDO PÚBLICO</div>
          <h1>Personalizar página web</h1>
          <p>Administra el contenido que verán las familias en el sitio de VetCare.</p>
        </div>
        <div class="cms-actions">
          <button type="button" class="btn btn-light" (click)="previewMode = true">Vista previa</button>
          <button type="button" class="btn btn-outline-success" (click)="saveDraft()" [disabled]="saving || publishing">
            {{ saving ? 'Guardando…' : 'Guardar borrador' }}
          </button>
          <button type="button" class="btn btn-primary-soft" (click)="publish()" [disabled]="saving || publishing">
            {{ publishing ? 'Publicando…' : 'Publicar cambios' }}
          </button>
        </div>
      </header>

      <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>

      <section class="cms-status" *ngIf="!previewMode" aria-label="Estado de publicación">
        <span><i class="status-dot draft-dot"></i> Borrador</span>
        <span>Último guardado: {{ state?.draftUpdatedAt ? (state?.draftUpdatedAt | date:'dd/MM/yyyy HH:mm') : 'Aún no guardado' }}</span>
        <span><i class="status-dot published-dot"></i> Publicado: {{ state?.publishedAt ? (state?.publishedAt | date:'dd/MM/yyyy HH:mm') : 'Aún no publicado' }}</span>
      </section>

      <div class="cms-layout" *ngIf="!previewMode">
        <nav class="cms-nav" aria-label="Secciones de personalización">
          <a href="#identidad">Identidad visual</a>
          <a href="#portada">Portada</a>
          <a href="#nosotros-editor">Nosotros</a>
          <a href="#servicios-editor">Servicios</a>
          <a href="#especialistas-editor">Especialistas</a>
          <a href="#galeria-editor">Galería</a>
          <a href="#contacto-editor">Contacto</a>
          <a href="#redes-editor">Redes sociales</a>
          <a href="#pie-editor">Pie de página</a>
        </nav>

        <main class="cms-sections">
          <section class="content-card cms-card" id="identidad">
            <div class="cms-card-heading"><div><span class="eyebrow">MARCA</span><h2>Identidad visual</h2><p>Logo y texto alternativo para accesibilidad.</p></div></div>
            <div class="cms-fields">
              <label class="cms-field">
                <span>Logo</span>
                <div class="cms-image-row">
                  <img *ngIf="draft.logo.src" [src]="draft.logo.src" [alt]="draft.logo.alt || 'Vista previa del logo'">
                  <input type="file" accept="image/png,image/jpeg,image/webp" (change)="uploadImage($event, 'logo')" [disabled]="uploadingImage === 'logo'">
                </div>
                <small>PNG, JPG o WebP · máximo 5 MB</small>
              </label>
              <label class="cms-field"><span>Descripción del logo</span><input class="form-control" [(ngModel)]="draft.logo.alt" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
            </div>
          </section>

          <section class="content-card cms-card" id="portada">
            <div class="cms-card-heading"><div><span class="eyebrow">INICIO</span><h2>Portada</h2><p>Mensaje principal e imagen destacada.</p></div></div>
            <div class="cms-fields">
              <label class="cms-field"><span>Texto superior</span><input class="form-control" [(ngModel)]="draft.hero.kicker" [ngModelOptions]="standaloneOptions" maxlength="150"></label>
              <label class="cms-field"><span>Título principal *</span><input class="form-control" [(ngModel)]="draft.hero.title" [ngModelOptions]="standaloneOptions" maxlength="200" required #heroTitle="ngModel" [class.is-invalid]="(heroTitle.touched || heroTitle.dirty || validateDraftFields) && fieldError(draft.hero.title, 'required')" required>
                <small class="field-error" *ngIf="(heroTitle.touched || heroTitle.dirty || validateDraftFields) && fieldError(draft.hero.title, 'required') as message">{{ message }}</small></label>
              <label class="cms-field cms-wide"><span>Descripción</span><textarea class="form-control" rows="3" [(ngModel)]="draft.hero.description" [ngModelOptions]="standaloneOptions" maxlength="1000"></textarea></label>
              <label class="cms-field"><span>Botón principal</span><input class="form-control" [(ngModel)]="draft.hero.primaryCta" [ngModelOptions]="standaloneOptions" maxlength="100"></label>
              <label class="cms-field"><span>Enlace a servicios</span><input class="form-control" [(ngModel)]="draft.hero.secondaryCta" [ngModelOptions]="standaloneOptions" maxlength="100"></label>
              <label class="cms-field cms-wide">
                <span>Imagen de portada</span>
                <div class="cms-image-row">
                  <img *ngIf="draft.hero.image" [src]="draft.hero.image" [alt]="draft.hero.imageAlt || 'Vista previa de portada'">
                  <input type="file" accept="image/png,image/jpeg,image/webp" (change)="uploadImage($event, 'hero')" [disabled]="uploadingImage === 'hero'">
                </div>
                <small>{{ uploadingImage === 'hero' ? 'Subiendo imagen…' : 'PNG, JPG o WebP · máximo 5 MB' }}</small>
              </label>
              <label class="cms-field cms-wide"><span>Texto alternativo de la portada</span><input class="form-control" [(ngModel)]="draft.hero.imageAlt" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
            </div>
          </section>

          <section class="content-card cms-card">
            <div class="cms-card-heading"><div><span class="eyebrow">PORTADA</span><h2>Mensajes destacados</h2><p>Beneficios que aparecen bajo la imagen principal.</p></div>
              <button type="button" class="btn btn-light btn-sm" (click)="addTrustPoint()">Añadir mensaje</button>
            </div>
            <div class="cms-list-editor">
              <div class="cms-list-row" *ngFor="let point of draft.trustPoints; let i = index; trackBy: trackByIndex">
                <input class="form-control" [attr.aria-label]="'Mensaje destacado ' + (i + 1)" [(ngModel)]="draft.trustPoints[i]" [ngModelOptions]="standaloneOptions" maxlength="120">
                <button type="button" class="btn btn-light btn-sm" (click)="removeDraftItem('trustPoints', i)" aria-label="Eliminar mensaje">Quitar</button>
              </div>
              <p class="cms-empty" *ngIf="!draft.trustPoints.length">No hay mensajes destacados.</p>
            </div>
          </section>

          <section class="content-card cms-card" id="nosotros-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">VETCARE</span><h2>Nosotros</h2><p>Presentación, misión, visión y valores de la clínica.</p></div></div>
            <div class="cms-fields">
              <label class="cms-field"><span>Texto superior</span><input class="form-control" [(ngModel)]="draft.about.kicker" [ngModelOptions]="standaloneOptions" maxlength="150"></label>
              <label class="cms-field"><span>Título *</span><input class="form-control" [(ngModel)]="draft.about.title" [ngModelOptions]="standaloneOptions" maxlength="200" #aboutTitle="ngModel" [class.is-invalid]="(aboutTitle.touched || aboutTitle.dirty || validateDraftFields) && fieldError(draft.about.title, 'required')" required>
                <small class="field-error" *ngIf="(aboutTitle.touched || aboutTitle.dirty || validateDraftFields) && fieldError(draft.about.title, 'required') as message">{{ message }}</small></label>
              <label class="cms-field cms-wide"><span>Descripción</span><textarea class="form-control" rows="3" [(ngModel)]="draft.about.description" [ngModelOptions]="standaloneOptions" maxlength="1500"></textarea></label>
              <label class="cms-field"><span>Misión</span><textarea class="form-control" rows="3" [(ngModel)]="draft.about.mission" [ngModelOptions]="standaloneOptions" maxlength="700"></textarea></label>
              <label class="cms-field"><span>Visión</span><textarea class="form-control" rows="3" [(ngModel)]="draft.about.vision" [ngModelOptions]="standaloneOptions" maxlength="700"></textarea></label>
              <label class="cms-field cms-wide"><span>Valores</span><textarea class="form-control" rows="2" [(ngModel)]="draft.about.values" [ngModelOptions]="standaloneOptions" maxlength="700"></textarea></label>
            </div>
          </section>

          <section class="content-card cms-card" id="servicios-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">CATÁLOGO</span><h2>Servicios</h2><p>Los cambios se mostrarán en el listado público y en su página de detalle.</p></div>
              <button type="button" class="btn btn-light btn-sm" (click)="addService()">Añadir servicio</button>
            </div>
            <article class="cms-repeat-card" *ngFor="let item of draft.services; let i = index; trackBy: trackByIndex">
              <div class="cms-repeat-heading"><h3>Servicio {{ i + 1 }}</h3><button type="button" class="cms-remove" (click)="removeDraftItem('services', i)">Quitar servicio</button></div>
              <div class="cms-fields">
                <label class="cms-field"><span>Nombre *</span><input class="form-control" [(ngModel)]="item.title" [ngModelOptions]="standaloneOptions" maxlength="120" #serviceTitle="ngModel" [class.is-invalid]="(serviceTitle.touched || serviceTitle.dirty || validateDraftFields) && fieldError(item.title, 'required')" required>
                <small class="field-error" *ngIf="(serviceTitle.touched || serviceTitle.dirty || validateDraftFields) && fieldError(item.title, 'required') as message">{{ message }}</small></label>
                <label class="cms-field"><span>Identificador URL *</span><input class="form-control" [(ngModel)]="item.slug" [ngModelOptions]="standaloneOptions" maxlength="80" placeholder="consulta-general" #serviceSlug="ngModel" [class.is-invalid]="(serviceSlug.touched || serviceSlug.dirty || validateDraftFields) && fieldError(item.slug, 'slug')" required>
                <small class="field-error" *ngIf="(serviceSlug.touched || serviceSlug.dirty || validateDraftFields) && fieldError(item.slug, 'slug') as message">{{ message }}</small></label>
                <label class="cms-field cms-wide"><span>Descripción</span><textarea class="form-control" rows="2" [(ngModel)]="item.description" [ngModelOptions]="standaloneOptions" maxlength="500"></textarea></label>
                <label class="cms-field"><span>¿Para qué sirve?</span><textarea class="form-control" rows="3" [(ngModel)]="item.purpose" [ngModelOptions]="standaloneOptions" maxlength="1000"></textarea></label>
                <label class="cms-field"><span>Duración estimada</span><input class="form-control" [(ngModel)]="item.duration" [ngModelOptions]="standaloneOptions" maxlength="100"></label>
                <label class="cms-field cms-wide">
                  <span>Imagen del servicio</span>
                  <div class="cms-image-row">
                    <img *ngIf="item.image" [src]="item.image" [alt]="item.imageAlt || 'Vista previa del servicio'">
                    <input type="file" accept="image/png,image/jpeg,image/webp" (change)="uploadImage($event, 'service', i)" [disabled]="uploadingImage === 'service-' + i">
                  </div>
                  <small>{{ uploadingImage === 'service-' + i ? 'Subiendo imagen…' : 'PNG, JPG o WebP · máximo 5 MB' }}</small>
                </label>
                <label class="cms-field cms-wide"><span>Texto alternativo de imagen</span><input class="form-control" [(ngModel)]="item.imageAlt" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
              </div>
              <div class="cms-sublist">
                <div class="cms-sublist-heading"><strong>Qué incluye</strong><button type="button" class="cms-add" (click)="addServiceItem(i, 'includes')">Añadir</button></div>
                <div class="cms-list-row" *ngFor="let text of item.includes; let j = index; trackBy: trackByIndex">
                  <input class="form-control" [attr.aria-label]="'Incluye ' + (j + 1)" [(ngModel)]="item.includes[j]" [ngModelOptions]="standaloneOptions" maxlength="200">
                  <button type="button" class="btn btn-light btn-sm" (click)="removeServiceItem(i, 'includes', j)">Quitar</button>
                </div>
              </div>
              <div class="cms-sublist">
                <div class="cms-sublist-heading"><strong>Opciones</strong><button type="button" class="cms-add" (click)="addServiceItem(i, 'choices')">Añadir</button></div>
                <div class="cms-list-row" *ngFor="let text of item.choices; let j = index; trackBy: trackByIndex">
                  <input class="form-control" [attr.aria-label]="'Opción ' + (j + 1)" [(ngModel)]="item.choices[j]" [ngModelOptions]="standaloneOptions" maxlength="100">
                  <button type="button" class="btn btn-light btn-sm" (click)="removeServiceItem(i, 'choices', j)">Quitar</button>
                </div>
              </div>
            </article>
            <p class="cms-empty" *ngIf="!draft.services.length">Aún no hay servicios configurados.</p>
          </section>

          <section class="content-card cms-card" id="especialistas-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">EQUIPO</span><h2>Especialistas</h2><p>Solo se publican los perfiles que agregues aquí.</p></div>
              <button type="button" class="btn btn-light btn-sm" (click)="addSpecialist()">Añadir especialista</button>
            </div>
            <article class="cms-repeat-card" *ngFor="let person of draft.specialists; let i = index; trackBy: trackByIndex">
              <div class="cms-repeat-heading"><h3>Especialista {{ i + 1 }}</h3><button type="button" class="cms-remove" (click)="removeDraftItem('specialists', i)">Quitar especialista</button></div>
              <div class="cms-fields">
                <label class="cms-field"><span>Nombre *</span><input class="form-control" [(ngModel)]="person.name" [ngModelOptions]="standaloneOptions" maxlength="120" #specialistName="ngModel" [class.is-invalid]="(specialistName.touched || specialistName.dirty || validateDraftFields) && fieldError(person.name, 'required')" required>
                <small class="field-error" *ngIf="(specialistName.touched || specialistName.dirty || validateDraftFields) && fieldError(person.name, 'required') as message">{{ message }}</small></label>
                <label class="cms-field"><span>Cargo o especialidad *</span><input class="form-control" [(ngModel)]="person.role" [ngModelOptions]="standaloneOptions" maxlength="120" #specialistRole="ngModel" [class.is-invalid]="(specialistRole.touched || specialistRole.dirty || validateDraftFields) && fieldError(person.role, 'required')" required>
                <small class="field-error" *ngIf="(specialistRole.touched || specialistRole.dirty || validateDraftFields) && fieldError(person.role, 'required') as message">{{ message }}</small></label>
                <label class="cms-field cms-wide"><span>Descripción</span><textarea class="form-control" rows="3" [(ngModel)]="person.bio" [ngModelOptions]="standaloneOptions" maxlength="1000"></textarea></label>
                <label class="cms-field cms-wide">
                  <span>Fotografía</span>
                  <div class="cms-image-row">
                    <img *ngIf="person.image" [src]="person.image" [alt]="person.imageAlt || 'Vista previa del especialista'">
                    <input type="file" accept="image/png,image/jpeg,image/webp" (change)="uploadImage($event, 'specialist', i)" [disabled]="uploadingImage === 'specialist-' + i">
                  </div>
                  <small>{{ uploadingImage === 'specialist-' + i ? 'Subiendo imagen…' : 'PNG, JPG o WebP · máximo 5 MB' }}</small>
                </label>
                <label class="cms-field cms-wide"><span>Texto alternativo</span><input class="form-control" [(ngModel)]="person.imageAlt" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
              </div>
            </article>
            <p class="cms-empty" *ngIf="!draft.specialists.length">No hay especialistas configurados; esta sección no se mostrará en la página.</p>
          </section>

          <section class="content-card cms-card" id="galeria-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">CLÍNICA</span><h2>Galería</h2><p>Agrega imágenes reales de VetCare y un texto descriptivo.</p></div>
              <button type="button" class="btn btn-light btn-sm" (click)="addGalleryItem()">Añadir imagen</button>
            </div>
            <article class="cms-repeat-card" *ngFor="let entry of draft.gallery; let i = index; trackBy: trackByIndex">
              <div class="cms-repeat-heading"><h3>Imagen {{ i + 1 }}</h3><button type="button" class="cms-remove" (click)="removeDraftItem('gallery', i)">Quitar imagen</button></div>
              <div class="cms-fields">
                <label class="cms-field cms-wide">
                  <span>Fotografía</span>
                  <div class="cms-image-row">
                    <img *ngIf="entry.image" [src]="entry.image" [alt]="entry.imageAlt || 'Vista previa de galería'">
                    <input type="file" accept="image/png,image/jpeg,image/webp" (change)="uploadImage($event, 'gallery', i)" [disabled]="uploadingImage === 'gallery-' + i">
                  </div>
                  <small>{{ uploadingImage === 'gallery-' + i ? 'Subiendo imagen…' : 'PNG, JPG o WebP · máximo 5 MB' }}</small>
                </label>
                <label class="cms-field"><span>Texto alternativo</span><input class="form-control" [(ngModel)]="entry.imageAlt" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
                <label class="cms-field"><span>Descripción</span><input class="form-control" [(ngModel)]="entry.caption" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
              </div>
            </article>
            <p class="cms-empty" *ngIf="!draft.gallery.length">No hay imágenes en la galería; esta sección no se mostrará.</p>
          </section>

          <section class="content-card cms-card" id="contacto-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">COMUNICACIÓN</span><h2>Contacto</h2><p>Información de contacto que se mostrará en la página pública.</p></div></div>
            <div class="cms-fields">
              <label class="cms-field"><span>Título</span><input class="form-control" [(ngModel)]="draft.contact.title" [ngModelOptions]="standaloneOptions" maxlength="150"></label>
              <label class="cms-field"><span>Dirección</span><input class="form-control" [(ngModel)]="draft.contact.address" [ngModelOptions]="standaloneOptions" maxlength="500"></label>
              <label class="cms-field"><span>Teléfono</span><input class="form-control" type="tel" [(ngModel)]="draft.contact.phone" [ngModelOptions]="standaloneOptions" pattern="[0-9]{9}" placeholder="987654321" #contactPhone="ngModel" [class.is-invalid]="(contactPhone.touched || contactPhone.dirty || validateDraftFields) && fieldError(draft.contact.phone, 'phone')" inputmode="numeric">
                <small class="field-error" *ngIf="(contactPhone.touched || contactPhone.dirty || validateDraftFields) && fieldError(draft.contact.phone, 'phone') as message">{{ message }}</small></label>
              <label class="cms-field"><span>Correo electrónico</span><input class="form-control" type="email" [(ngModel)]="draft.contact.email" [ngModelOptions]="standaloneOptions" maxlength="254" #contactEmail="ngModel" [class.is-invalid]="(contactEmail.touched || contactEmail.dirty || validateDraftFields) && fieldError(draft.contact.email, 'email')">
                <small class="field-error" *ngIf="(contactEmail.touched || contactEmail.dirty || validateDraftFields) && fieldError(draft.contact.email, 'email') as message">{{ message }}</small></label>
              <label class="cms-field cms-wide"><span>Horario de atención</span><input class="form-control" [(ngModel)]="draft.contact.openingHours" [ngModelOptions]="standaloneOptions" maxlength="500"></label>
              <label class="cms-field cms-wide"><span>Descripción</span><textarea class="form-control" rows="2" [(ngModel)]="draft.contact.description" [ngModelOptions]="standaloneOptions" maxlength="1000"></textarea></label>
            </div>
          </section>

          <section class="content-card cms-card" id="redes-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">CANALES</span><h2>Redes sociales</h2><p>Usa enlaces HTTPS completos. Los campos vacíos no aparecerán en la página.</p></div></div>
            <div class="cms-fields">
              <label class="cms-field"><span>Facebook</span><input class="form-control" type="url" [(ngModel)]="draft.socialLinks.facebook" [ngModelOptions]="standaloneOptions" placeholder="https://" #facebook="ngModel" [class.is-invalid]="(facebook.touched || facebook.dirty || validateDraftFields) && fieldError(draft.socialLinks.facebook, 'link')" maxlength="2048">
                <small class="field-error" *ngIf="(facebook.touched || facebook.dirty || validateDraftFields) && fieldError(draft.socialLinks.facebook, 'link') as message">{{ message }}</small></label>
              <label class="cms-field"><span>Instagram</span><input class="form-control" type="url" [(ngModel)]="draft.socialLinks.instagram" [ngModelOptions]="standaloneOptions" placeholder="https://" #instagram="ngModel" [class.is-invalid]="(instagram.touched || instagram.dirty || validateDraftFields) && fieldError(draft.socialLinks.instagram, 'link')" maxlength="2048">
                <small class="field-error" *ngIf="(instagram.touched || instagram.dirty || validateDraftFields) && fieldError(draft.socialLinks.instagram, 'link') as message">{{ message }}</small></label>
              <label class="cms-field"><span>WhatsApp</span><input class="form-control" type="url" [(ngModel)]="draft.socialLinks.whatsapp" [ngModelOptions]="standaloneOptions" placeholder="https://" #whatsapp="ngModel" [class.is-invalid]="(whatsapp.touched || whatsapp.dirty || validateDraftFields) && fieldError(draft.socialLinks.whatsapp, 'link')" maxlength="2048">
                <small class="field-error" *ngIf="(whatsapp.touched || whatsapp.dirty || validateDraftFields) && fieldError(draft.socialLinks.whatsapp, 'link') as message">{{ message }}</small></label>
              <label class="cms-field"><span>TikTok</span><input class="form-control" type="url" [(ngModel)]="draft.socialLinks.tiktok" [ngModelOptions]="standaloneOptions" placeholder="https://" #tiktok="ngModel" [class.is-invalid]="(tiktok.touched || tiktok.dirty || validateDraftFields) && fieldError(draft.socialLinks.tiktok, 'link')" maxlength="2048">
                <small class="field-error" *ngIf="(tiktok.touched || tiktok.dirty || validateDraftFields) && fieldError(draft.socialLinks.tiktok, 'link') as message">{{ message }}</small></label>
            </div>
          </section>

          <section class="content-card cms-card" id="pie-editor">
            <div class="cms-card-heading"><div><span class="eyebrow">CIERRE</span><h2>Pie de página</h2><p>Texto breve e información legal.</p></div></div>
            <div class="cms-fields">
              <label class="cms-field cms-wide"><span>Descripción</span><textarea class="form-control" rows="2" [(ngModel)]="draft.footer.description" [ngModelOptions]="standaloneOptions" maxlength="1000"></textarea></label>
              <label class="cms-field cms-wide"><span>Copyright</span><input class="form-control" [(ngModel)]="draft.footer.copyright" [ngModelOptions]="standaloneOptions" maxlength="250"></label>
            </div>
          </section>

          <div class="cms-bottom-actions">
            <button type="button" class="btn btn-outline-success" (click)="saveDraft()" [disabled]="saving || publishing">{{ saving ? 'Guardando…' : 'Guardar borrador' }}</button>
            <button type="button" class="btn btn-primary-soft" (click)="publish()" [disabled]="saving || publishing">{{ publishing ? 'Publicando…' : 'Publicar cambios' }}</button>
          </div>
        </main>
      </div>

      <section class="cms-preview" *ngIf="previewMode">
        <header class="cms-preview-toolbar">
          <div><strong>Vista previa del borrador</strong><span>Esta vista todavía no publica los cambios.</span></div>
          <div class="cms-actions">
            <button type="button" class="btn btn-light" (click)="previewMode = false">Volver al editor</button>
            <button type="button" class="btn btn-outline-success" (click)="saveDraft()" [disabled]="saving || publishing">Guardar borrador</button>
            <button type="button" class="btn btn-primary-soft" (click)="publish()" [disabled]="saving || publishing">Publicar cambios</button>
          </div>
        </header>
        <div class="cms-preview-page">
          <header class="public-nav">
            <a class="public-brand" routerLink="/" aria-label="VetCare inicio"><img [src]="draft.logo.src" [alt]="draft.logo.alt"></a>
            <nav aria-label="Navegación de vista previa"><a href="#preview-inicio">Inicio</a><a href="#preview-servicios">Servicios</a><a href="#preview-nosotros">Nosotros</a><a href="#preview-contacto">Contacto</a></nav>
          </header>
          <main>
            <section class="public-hero" id="preview-inicio">
              <div class="hero-copy"><span class="hero-kicker">{{ draft.hero.kicker }}</span><h1>{{ draft.hero.title }}</h1><p>{{ draft.hero.description }}</p><div class="hero-actions"><span class="hero-primary">{{ draft.hero.primaryCta }}</span><a class="hero-secondary" href="#preview-servicios">{{ draft.hero.secondaryCta }} <span>›</span></a></div></div>
              <img class="hero-photo" [src]="draft.hero.image" [alt]="draft.hero.imageAlt">
            </section>
            <section class="trust-strip" *ngIf="draft.trustPoints.length"><div *ngFor="let point of draft.trustPoints; let i = index"><span class="trust-icon">{{ ['♧','✹','▦'][i % 3] }}</span><strong>{{ point }}</strong></div></section>
            <section class="public-services" id="preview-servicios" *ngIf="draft.services.length">
              <div class="section-title"><span>VETCARE · SERVICIOS</span><h2>Nuestros servicios</h2></div>
              <div class="service-cards"><article class="service-card" *ngFor="let item of draft.services"><img class="service-image" [src]="item.image" [alt]="item.imageAlt"><div class="service-content"><h3>{{ item.title }}</h3><p>{{ item.description }}</p></div></article></div>
            </section>
            <section class="about-section" id="preview-nosotros">
              <div class="about-photo"><img [src]="draft.hero.image" [alt]="draft.hero.imageAlt"><span class="about-photo-label">{{ draft.about.kicker }}</span></div>
              <div class="about-content"><span class="about-kicker">{{ draft.about.kicker }}</span><h2>{{ draft.about.title }}</h2><p>{{ draft.about.description }}</p><div class="about-points"><article *ngIf="draft.about.mission"><span>♡</span><div><h3>Nuestra misión</h3><p>{{ draft.about.mission }}</p></div></article><article *ngIf="draft.about.vision"><span>✦</span><div><h3>Nuestra visión</h3><p>{{ draft.about.vision }}</p></div></article><article *ngIf="draft.about.values"><span>✓</span><div><h3>Nuestros valores</h3><p>{{ draft.about.values }}</p></div></article></div></div>
            </section>
            <section class="cms-preview-cards" *ngIf="draft.specialists.length"><div class="section-title"><span>VETCARE</span><h2>Nuestros especialistas</h2></div><div class="cms-preview-grid"><article *ngFor="let person of draft.specialists"><img [src]="person.image" [alt]="person.imageAlt"><h3>{{ person.name }}</h3><strong>{{ person.role }}</strong><p>{{ person.bio }}</p></article></div></section>
            <section class="cms-preview-cards" *ngIf="draft.gallery.length"><div class="section-title"><span>VETCARE</span><h2>Galería</h2></div><div class="cms-gallery-grid"><figure *ngFor="let entry of draft.gallery"><img [src]="entry.image" [alt]="entry.imageAlt"><figcaption>{{ entry.caption }}</figcaption></figure></div></section>
          </main>
          <footer class="site-footer" id="preview-contacto"><div class="footer-main"><div class="footer-about"><a class="footer-brand" routerLink="/"><img class="footer-brand-img" [src]="draft.logo.src" [alt]="draft.logo.alt"></a><p>{{ draft.footer.description }}</p></div><div class="footer-column"><h3>{{ draft.contact.title }}</h3><p>{{ draft.contact.description }}</p><span *ngIf="draft.contact.address">{{ draft.contact.address }}</span><span *ngIf="draft.contact.phone">{{ draft.contact.phone }}</span><span *ngIf="draft.contact.email">{{ draft.contact.email }}</span><span *ngIf="draft.contact.openingHours">{{ draft.contact.openingHours }}</span></div><div class="footer-column"><h3>Redes sociales</h3><a *ngFor="let network of socialEntries()" [href]="network.url" target="_blank" rel="noopener noreferrer">{{ network.label }}</a></div></div><div class="footer-bottom"><span>{{ draft.footer.copyright }}</span><span>Vista previa</span></div></footer>
        </div>
      </section>
    </section>

    <ng-template #loadingState>
      <div class="content-card cms-loading" *ngIf="loading">Cargando el contenido del sitio…</div>
      <div class="alert alert-warning" *ngIf="!loading && errorMessage" role="alert">{{ errorMessage }}</div>
    </ng-template>
  `
})
export class SiteEditorComponent implements OnInit {
  private readonly feedback = inject(ActionFeedbackService);
  readonly standaloneOptions = { standalone: true };
  state: SiteContentState | null = null;
  draft: SiteContent | null = null;
  loading = true;
  saving = false;
  publishing = false;
  previewMode = false;
  validateDraftFields = false;
  uploadingImage: string | null = null;
  errorMessage = '';

  constructor(private readonly contentApi: SiteContentService) {}

  ngOnInit(): void {
    this.contentApi.getManageState().subscribe({
      next: state => {
        this.applyState(state);
        this.loading = false;
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  saveDraft(): void {
    if (!this.draft || this.saving || this.publishing || !this.canSave(this.draft)) return;
    this.saving = true;
    this.errorMessage = '';
    this.contentApi.saveDraft(this.draft).subscribe({
      next: state => {
        this.applyState(state);
        this.feedback.complete('Borrador guardado', 'El borrador se guardó correctamente.');
        this.saving = false;
      },
      error: (error: ApiError) => {
        this.feedback.showError(error.message);
        this.saving = false;
      }
    });
  }

  async publish(): Promise<void> {
    if (!this.draft || this.saving || this.publishing || !this.canSave(this.draft) || !await this.feedback.confirm({
      title: '¿Publicar cambios?',
      message: 'El contenido actualizado será visible para todas las personas que visiten VetCare.',
      label: 'Publicar cambios'
    })) return;
    this.publishing = true;
    this.errorMessage = '';
    this.contentApi.saveDraft(this.draft).pipe(
      switchMap(() => this.contentApi.publish())
    ).subscribe({
      next: state => {
        this.applyState(state);
        this.feedback.complete('Cambios publicados', 'Los cambios ya están publicados en la página web.');
        this.publishing = false;
      },
      error: (error: ApiError) => {
        this.feedback.showError(error.message);
        this.publishing = false;
      }
    });
  }

  fieldError(input: string, rule: FieldRule): string {
    const value = input.trim();
    switch (rule) {
      case 'required': return value ? '' : 'Completa este campo.';
      case 'slug': return SLUG.test(value) ? '' : 'Usa minúsculas y números separados por guiones, como consulta-general.';
      case 'email': return !value || validEmail(value) ? '' : 'Ingresa un correo válido.';
      case 'phone': return !value || validPhone(value) ? '' : 'Ingresa exactamente 9 dígitos, sin espacios ni prefijo.';
      case 'link': return !value || validHttpsLink(value) ? '' : 'Ingresa un enlace completo que empiece con https://.';
    }
  }

  private canSave(draft: SiteContent): boolean {
    const required = [
      draft.hero.title, draft.about.title, ...draft.services.map(service => service.title),
      ...draft.specialists.flatMap(person => [person.name, person.role])
    ];
    const slugs = draft.services.map(service => service.slug.trim());
    const missing = required.some(value => this.fieldError(value, 'required'));
    const invalidSlug = slugs.some(value => this.fieldError(value, 'slug'));
    const duplicateSlug = new Set(slugs).size !== slugs.length;
    const invalidContact = this.fieldError(draft.contact.email, 'email') || this.fieldError(draft.contact.phone, 'phone');
    const invalidLink = Object.values(draft.socialLinks).some(value => this.fieldError(value, 'link'));
    if (!missing && !invalidSlug && !duplicateSlug && !invalidContact && !invalidLink) return true;
    this.previewMode = false;
    this.validateDraftFields = true;
    this.errorMessage = duplicateSlug && !invalidSlug
      ? 'Cada servicio debe tener un identificador URL distinto.'
      : 'Revisa los campos marcados antes de guardar o publicar.';
    return false;
  }

  addTrustPoint(): void {
    if (!this.draft) return;
    this.draft.trustPoints.push('');
    this.feedback.complete('Campo de mensaje añadido', 'Escribe el mensaje destacado y guarda el borrador.');
  }

  addService(): void {
    if (!this.draft) return;
    this.draft.services.push({ slug: '', title: '', description: '', image: '', imageAlt: '', purpose: '', includes: [], duration: '', choices: [] });
    this.feedback.complete('Ficha de servicio añadida', 'Completa los datos del servicio y guarda el borrador.');
  }

  addSpecialist(): void {
    if (!this.draft) return;
    this.draft.specialists.push({ name: '', role: '', bio: '', image: '', imageAlt: '' });
    this.feedback.complete('Ficha de especialista añadida', 'Completa los datos del especialista y guarda el borrador.');
  }

  addGalleryItem(): void {
    if (!this.draft) return;
    this.draft.gallery.push({ image: '', imageAlt: '', caption: '' });
    this.feedback.complete('Espacio para imagen añadido', 'Selecciona una imagen para la galería y guarda el borrador.');
  }

  removeDraftItem(field: 'trustPoints' | 'services' | 'specialists' | 'gallery', index: number): void {
    const removed = this.draft?.[field].splice(index, 1);
    if (!removed?.length) return;
    const titles = {
      trustPoints: 'Mensaje retirado',
      services: 'Servicio retirado',
      specialists: 'Especialista retirado',
      gallery: 'Imagen retirada'
    };
    this.feedback.complete(titles[field], 'El elemento se quitó del editor. Guarda el borrador para conservar el cambio.');
  }

  addServiceItem(index: number, field: ServiceList): void {
    const service = this.draft?.services[index];
    if (!service) return;
    service[field].push('');
    this.feedback.complete('Campo añadido', 'Completa el nuevo campo del servicio y guarda el borrador.');
  }

  removeServiceItem(index: number, field: ServiceList, itemIndex: number): void {
    const removed = this.draft?.services[index]?.[field].splice(itemIndex, 1);
    if (!removed?.length) return;
    this.feedback.complete('Campo retirado', 'El elemento se quitó del servicio. Guarda el borrador para conservar el cambio.');
  }

  uploadImage(event: Event, area: ImageArea, index?: number): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.draft) return;
    this.errorMessage = '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.errorMessage = 'Selecciona una imagen PNG, JPG o WebP.';
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'La imagen debe tener contenido y pesar como máximo 5 MB.';
      return;
    }
    const key = index === undefined ? area : `${area}-${index}`;
    this.uploadingImage = key;
    this.contentApi.uploadImage(file).subscribe({
      next: response => {
        this.setImage(area, response.url, index);
        this.uploadingImage = null;
        this.feedback.complete('Imagen cargada', 'Guarda el borrador para conservar el cambio.');
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.uploadingImage = null;
      }
    });
  }

  socialEntries(): { label: string; url: string }[] {
    if (!this.draft) return [];
    return [
      { label: 'Facebook', url: this.draft.socialLinks.facebook },
      { label: 'Instagram', url: this.draft.socialLinks.instagram },
      { label: 'WhatsApp', url: this.draft.socialLinks.whatsapp },
      { label: 'TikTok', url: this.draft.socialLinks.tiktok }
    ].filter(entry => !!entry.url);
  }

  trackByIndex(index: number): number {
    return index;
  }

  private setImage(area: ImageArea, url: string, index?: number): void {
    if (!this.draft) return;
    if (area === 'logo') this.draft.logo.src = url;
    else if (area === 'hero') this.draft.hero.image = url;
    else if (area === 'service' && index !== undefined) this.draft.services[index].image = url;
    else if (area === 'specialist' && index !== undefined) this.draft.specialists[index].image = url;
    else if (area === 'gallery' && index !== undefined) this.draft.gallery[index].image = url;
  }

  private applyState(state: SiteContentState): void {
    this.state = state;
    this.draft = JSON.parse(JSON.stringify(state.draft)) as SiteContent;
    this.draft.contact.phone = displayPhone(this.draft.contact.phone);
  }
}
