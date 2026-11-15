import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, forkJoin, of } from 'rxjs';
import { switchMap, map, catchError } from 'rxjs/operators';
import { ApplicationRisk, TriggeredRule, PriorityLevel } from '../models/application-risk.model';
import { ClusterProfile, StatisticalSummary } from '../models/analytics.model';
import { AnalyticsEngineService } from './analytics-engine.service';
import { DecisionSupportService } from './decision-support.service';
import { ApplicationApiService } from './application-api.service';
import { ApplicationResponse, RiskAssessmentResponse } from '../models/api-contracts.model';

@Injectable({
  providedIn: 'root'
})
export class ApplicationDataService {

  private applicationsSubject = new BehaviorSubject<ApplicationRisk[]>([]);
  public applications$: Observable<ApplicationRisk[]> = this.applicationsSubject.asObservable();

  private centroidsSubject = new BehaviorSubject<number[][]>([]);
  public centroids$: Observable<number[][]> = this.centroidsSubject.asObservable();

  private clusterProfilesSubject = new BehaviorSubject<ClusterProfile[]>([]);
  public clusterProfiles$: Observable<ClusterProfile[]> = this.clusterProfilesSubject.asObservable();

  private summarySubject = new BehaviorSubject<StatisticalSummary | null>(null);
  public summary$: Observable<StatisticalSummary | null> = this.summarySubject.asObservable();

  private readonly clusterNames = [
    'Perfil Perimetral Crítico',
    'Perfil Governança & LGPD',
    'Perfil Operacional Estável'
  ];
  private readonly clusterColors = ['#ef4444', '#f59e0b', '#10b981'];

  constructor(
    private analyticsEngine: AnalyticsEngineService,
    private decisionSupport: DecisionSupportService,
    private applicationApi: ApplicationApiService
  ) {
    this.initializePortfolio();
  }

  public initializePortfolio(): void {
    this.applicationApi.listActive().pipe(
      switchMap(appResponses => {
        if (appResponses.length === 0) {
          return of({ apps: [] as ApplicationRisk[], centroids: [] as number[][] });
        }

        // Para cada aplicação, busca a última avaliação (404 → null, sem bloquear as outras)
        const assessmentRequests = appResponses.map(appResponse =>
          this.applicationApi.getLatestAssessment(appResponse.id).pipe(
            catchError(err => {
              if (err.status === 404) {
                return of(null as RiskAssessmentResponse | null);
              }
              console.error(`Erro ao buscar avaliação para ${appResponse.code ?? appResponse.id}`, err);
              return of(null as RiskAssessmentResponse | null);
            })
          )
        );

        return forkJoin(assessmentRequests).pipe(
          map(assessments => {
            // Mapeia ApplicationResponse + RiskAssessmentResponse → ApplicationRisk
            const appRisks = appResponses.map((appResponse, i) =>
              this.mapToApplicationRisk(appResponse, assessments[i])
            );

            // Executa K-Means sobre todos os indicadores cadastrais
            const kMeansResult = this.analyticsEngine.runKMeans(appRisks, 3);

            // Atribui cluster a cada app
            const appRisksWithClusters = appRisks.map((app, i) => ({
              ...app,
              clusterId: kMeansResult.assignments[i] ?? 0,
              clusterName: this.clusterNames[kMeansResult.assignments[i] ?? 0],
              clusterColor: this.clusterColors[kMeansResult.assignments[i] ?? 0]
            }));

            return { apps: appRisksWithClusters, centroids: kMeansResult.centroids };
          })
        );
      })
    ).subscribe({
      next: ({ apps, centroids }) => {
        // Apps avaliadas ordenadas por RPI desc; não avaliadas no final
        const assessed = apps
          .filter(a => a.rpiScore !== null)
          .sort((a, b) => (b.rpiScore as number) - (a.rpiScore as number));
        const unassessed = apps.filter(a => a.rpiScore === null);
        const sorted = [...assessed, ...unassessed];

        this.centroidsSubject.next(centroids);
        this.applicationsSubject.next(sorted);
        this.updateAggregates(sorted, centroids);
      },
      error: err => console.error('Falha ao carregar carteira de aplicações', err)
    });
  }

  public getApplications(): ApplicationRisk[] {
    return this.applicationsSubject.getValue();
  }

  public getApplicationById(id: string): ApplicationRisk | undefined {
    return this.getApplications().find(a => a.id === id);
  }

  public getCentroids(): number[][] {
    return this.centroidsSubject.getValue();
  }

  public getClusterProfiles(): ClusterProfile[] {
    return this.clusterProfilesSubject.getValue();
  }

  public getSummary(): StatisticalSummary {
    const current = this.summarySubject.getValue();
    if (current) return current;
    return this.analyticsEngine.calculateStatisticalSummary(this.getApplications());
  }

  /**
   * Simula em tempo real uma modificação em uma aplicação sem persistir na lista principal.
   * RPI, prioridade, fatores-chave e ações recomendadas são calculados localmente pelo DecisionSupportService.
   */
  public simulateApplication(draftApp: ApplicationRisk): ApplicationRisk {
    const centroids = this.getCentroids();
    const clonedDraft: ApplicationRisk = JSON.parse(JSON.stringify(draftApp));
    const evaluated = this.decisionSupport.evaluateApplication(clonedDraft, centroids);
    evaluated.isSimulated = true;
    evaluated.originalRpiScore = draftApp.originalRpiScore !== undefined ? draftApp.originalRpiScore : draftApp.rpiScore;
    evaluated.originalPriority = draftApp.originalPriority !== undefined ? draftApp.originalPriority : draftApp.priorityLevel;
    return evaluated;
  }

  /**
   * Atualiza uma aplicação cadastral na carteira preservando os dados oficiais do backend.
   * Cenários simulados (isSimulated = true) são isolados e não modificam a carteira oficial em memória.
   */
  public updateApplication(updatedApp: ApplicationRisk): void {
    if (updatedApp.isSimulated) {
      return;
    }

    const currentApps = this.getApplications().map(app => {
      if (app.id !== updatedApp.id) {
        return app;
      }

      return {
        ...updatedApp,
        rpiScore: app.rpiScore,
        priorityLevel: app.priorityLevel,
        priorityLabel: app.priorityLabel,
        triggeredRules: app.triggeredRules,
        keyFactors: app.keyFactors,
        recommendedActions: app.recommendedActions,
        isSimulated: false
      };
    });

    const centroids = this.getCentroids();

    // Reordena: avaliadas por RPI desc, não avaliadas no final
    const assessed = currentApps
      .filter(a => a.rpiScore !== null)
      .sort((a, b) => (b.rpiScore as number) - (a.rpiScore as number));
    const unassessed = currentApps.filter(a => a.rpiScore === null);
    const sorted = [...assessed, ...unassessed];

    this.applicationsSubject.next(sorted);
    this.updateAggregates(sorted, centroids);
  }

  /**
   * Recarrega a carteira do backend.
   */
  public resetToDefaults(): void {
    this.initializePortfolio();
  }

  // ---------------------------------------------------------------------------
  // Mapeamento: ApplicationResponse + RiskAssessmentResponse → ApplicationRisk
  // ---------------------------------------------------------------------------

  private mapToApplicationRisk(
    app: ApplicationResponse,
    assessment: RiskAssessmentResponse | null
  ): ApplicationRisk {
    const triggeredRules: TriggeredRule[] = (assessment?.triggeredRules ?? []).map(r => ({
      code: r.ruleCode,
      title: r.ruleCode,
      description: r.description ?? '',
      impact: r.effect ?? ''
      // severity: omitido — não disponível no backend DTO
    }));

    return {
      id: app.id,
      code: app.code,
      name: app.name,
      category: app.category ?? '',
      description: '',  // não presente no DTO do backend
      criticalVulnerabilities: app.criticalVulnerabilities,
      totalVulnerabilities: app.totalVulnerabilities,
      businessCriticality: app.businessCriticality ?? 'MEDIA',
      internetExposed: app.internetExposed,
      incidentHistory: app.incidentHistory,
      userCount: app.userCount,
      daysSinceLastAudit: app.daysSinceLastAudit,
      dataSensitivity: app.dataSensitivity ?? 'INTERNO',
      rpiScore: assessment != null ? Number(assessment.rpiScore) : null,
      priorityLevel: (assessment?.priority as PriorityLevel) ?? null,
      priorityLabel: '',  // não presente no DTO do backend
      // clusterId/clusterName/clusterColor serão sobrescritos pelo K-Means após o mapeamento
      clusterId: 0,
      clusterName: '',
      clusterColor: '',
      triggeredRules,
      keyFactors: [],          // não presente no DTO do backend
      recommendedActions: []   // não presente no DTO do backend
    };
  }

  // ---------------------------------------------------------------------------
  // Agregações
  // ---------------------------------------------------------------------------

  private updateAggregates(apps: ApplicationRisk[], centroids: number[][]): void {
    const summary = this.analyticsEngine.calculateStatisticalSummary(apps);
    this.summarySubject.next(summary);

    const profiles = this.analyticsEngine.getClusterProfiles(apps, centroids);
    this.clusterProfilesSubject.next(profiles);
  }
}
