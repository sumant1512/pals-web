import { Component } from '@angular/core';
import { ContactForm } from './contact-form';
import { CONTACT_EMAIL } from '../../constants/config';

@Component({
  selector: 'app-contact-form',
  templateUrl: './contact-form.component.html',
  styleUrls: ['./contact-form.component.scss'],
})
export class ContactFormComponent {
  contactForm = ContactForm();
  isModalOpen = false;
  modalMessage = '';


  closeModal(): void {
    this.isModalOpen = false;
  }

  /**
   * The store's backend (Scan4Earn) has no contact-message service, so the enquiry is handed to the shopper's own
   * email app, addressed to the store — nothing is lost and no server is needed.
   */
  contact(): void {
    if (!this.contactForm.valid) {
      this.contactForm.markAllAsTouched();
      return;
    }
    const v = this.contactForm.value as { name?: string; phone?: string; email?: string; message?: string };
    const body = `${v.message || ''}\n\n— ${v.name || ''}\n${v.phone || ''}\n${v.email || ''}`;
    const href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Enquiry from ${v.name || 'website'}`)}&body=${encodeURIComponent(body)}`;
    if (typeof window !== 'undefined') window.location.href = href;
    this.modalMessage = 'Your email app is opening with your message. Send it and we will get back to you soon.';
    this.isModalOpen = true;
    this.contactForm.reset();
  }
}
