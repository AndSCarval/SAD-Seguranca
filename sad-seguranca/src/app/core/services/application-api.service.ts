import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApplicationRequest,
  ApplicationResponse,
  AssessmentRequest,
  RiskAssessmentResponse
} from '../models/api-contracts.model';

@Injectable({
  providedIn: 'root'
})
export class ApplicationApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;
  private readonly applicationsUrl = `${this.baseUrl}/applications`;
  private readonly assessmentsUrl = `${this.baseUrl}/assessments`;

  // =========================================================================
  // Operações de Aplicações (/api/applications)
  // =========================================================================

  /**
   * Lista todas as aplicações ativas cadastradas no backend.
   * GET /api/applications
   */
  listActive(): Observable<ApplicationResponse[]> {
    return this.http.get<ApplicationResponse[]>(this.applicationsUrl);
  }

  /**
   * Busca uma aplicação ativa pelo seu identificador UUID.
   * GET /api/applications/{id}
   */
  findById(id: string): Observable<ApplicationResponse> {
    return this.http.get<ApplicationResponse>(`${this.applicationsUrl}/${id}`);
  }

  /**
   * Cadastra uma nova aplicação no backend.
   * POST /api/applications
   */
  create(request: ApplicationRequest): Observable<ApplicationResponse> {
    return this.http.post<ApplicationResponse>(this.applicationsUrl, request);
  }

  /**
   * Atualiza os indicadores e dados cadastrais de uma aplicação existente.
   * PUT /api/applications/{id}
   */
  update(id: string, request: ApplicationRequest): Observable<ApplicationResponse> {
    return this.http.put<ApplicationResponse>(`${this.applicationsUrl}/${id}`, request);
  }

  /**
   * Realiza a exclusão lógica da aplicação (active = false).
   * DELETE /api/applications/{id}
   */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.applicationsUrl}/${id}`);
  }

  // =========================================================================
  // Operações de Avaliação de Risco (/api/assessments)
  // =========================================================================

  /**
   * Solicita a avaliação de risco de uma aplicação pelo seu UUID.
   * POST /api/assessments/applications/{applicationId}
   */
  evaluateApplication(applicationId: string): Observable<RiskAssessmentResponse> {
    return this.http.post<RiskAssessmentResponse>(`${this.assessmentsUrl}/applications/${applicationId}`, {});
  }

  /**
   * Solicita a avaliação de risco informando payload completo (AssessmentRequest).
   * POST /api/assessments
   */
  evaluateWithRequest(request: AssessmentRequest): Observable<RiskAssessmentResponse> {
    return this.http.post<RiskAssessmentResponse>(this.assessmentsUrl, request);
  }

  /**
   * Consulta uma avaliação de risco específica pelo seu identificador UUID.
   * GET /api/assessments/{id}
   */
  getAssessmentById(id: string): Observable<RiskAssessmentResponse> {
    return this.http.get<RiskAssessmentResponse>(`${this.assessmentsUrl}/${id}`);
  }

  /**
   * Consulta o histórico completo de avaliações de uma aplicação ativa pelo UUID da aplicação.
   * GET /api/assessments/applications/{applicationId}
   */
  getAssessmentHistory(applicationId: string): Observable<RiskAssessmentResponse[]> {
    return this.http.get<RiskAssessmentResponse[]>(`${this.assessmentsUrl}/applications/${applicationId}`);
  }

  /**
   * Consulta a avaliação de risco mais recente de uma aplicação ativa pelo UUID da aplicação.
   * GET /api/assessments/applications/{applicationId}/latest
   */
  getLatestAssessment(applicationId: string): Observable<RiskAssessmentResponse> {
    return this.http.get<RiskAssessmentResponse>(`${this.assessmentsUrl}/applications/${applicationId}/latest`);
  }
}
