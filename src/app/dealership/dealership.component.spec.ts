import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DealershipComponent } from './dealership.component';

describe('DealershipComponent', () => {
  let fixture: ComponentFixture<DealershipComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DealershipComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DealershipComponent);
    element = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('creates the dealership page', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders a descriptive primary heading', () => {
    const heading = element.querySelector('h1');

    expect(heading?.textContent).toContain('Become a Wall Paint Dealer or Distributor');
  });

  it('links dealership enquiry calls to the existing Contact page', () => {
    const contactLinks = Array.from(element.querySelectorAll<HTMLAnchorElement>('a.button'));

    expect(contactLinks.length).toBeGreaterThan(0);
    expect(contactLinks.every((link) => link.getAttribute('href') === '/contact')).toBeTrue();
  });

  it('renders the product categories and dealer FAQs', () => {
    expect(element.querySelectorAll('.product-tags li').length).toBe(9);
    expect(element.querySelectorAll('.faq-list details').length).toBe(5);
  });
});
