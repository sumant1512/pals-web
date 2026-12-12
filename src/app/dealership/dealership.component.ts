import { Component } from '@angular/core';
import { SharedModule } from '../shared/shared.module';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dealership',
  standalone: true,
  imports: [SharedModule, CommonModule],
  templateUrl: './dealership.component.html',
  styleUrl: './dealership.component.scss'
})
export class DealershipComponent {

}
