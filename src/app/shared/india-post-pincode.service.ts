import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface IndiaPostOffice {
  Name: string;
  District: string;
  State: string;
  Country: string;
  Block: string;
  Pincode: string;
}

interface IndiaPostResponse {
  Status: string;
  PostOffice: IndiaPostOffice[] | null;
}

@Injectable({ providedIn: 'root' })
export class IndiaPostPincodeService {
  private readonly http = inject(HttpClient);

  lookup(pincode: string): Observable<IndiaPostOffice[]> {
    return this.http
      .get<IndiaPostResponse[]>(`https://api.postalpincode.in/pincode/${pincode}`)
      .pipe(map((response) => response[0]?.Status === 'Success' ? response[0].PostOffice ?? [] : []));
  }
}
