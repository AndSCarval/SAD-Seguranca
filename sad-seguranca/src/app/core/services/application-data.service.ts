import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, EMPTY, Observable, Subscription, forkJoin, of } from 'rxjs';
import { switchMap, map, catchError, distinctUntilChanged } from 'rxjs/operators';
import { ApplicationRisk, CriterionBreakdown, TriggeredRule, PriorityLevel } from '../models/application-risk.model';
import { ClusterProfile, StatisticalSummary } from '../models/analytics.model';
import { AnalyticsEngineService } from './analytics-engine.service';
import { DecisionSupportService } from './decision-support.service';
import { ApplicationApiService } from './application-api.service';
import { AuthService } from './auth.service';
import { ApplicationRequest, ApplicationResponse, AssessmentRuleResponse, RiskAssessmentResponse } from '../models/api-contracts.model';

@Injectable({
  providedIn: 'root'
})
export class ApplicationDataService implements OnDestroy {

  private applicationsSubject = new BehaviorSubject<ApplicationRisk[]>([]);
  public applications$: Observable<ApplicationRisk[]> = this.applicationsSubject.asObservable();

  private centroidsSubject = new BehaviorSubject<number[][]>([]);
  public centroids$: Observable<number[][]> = this.centroidsSubject.asObservable();

  private clusterProfilesSubject = new BehaviorSubject<ClusterProfile[]>([]);
  public clusterProfiles$: Observable<ClusterProfile[]> = this.clusterProfilesSubject.asObservable();

  private summarySubject = new BehaviorSubject<StatisticalSummary | null>(null);
  public summary$: Observable<StatisticalSummary | null> = this.summarySubject.asObservable();

  private readonly authSessionSubscription: Subscription;
  private currentSessionKey: string | null = null;

  private readonly clusterNames = [
    'Perfil Perimetral Crítico',
    'Perfil Governança & LGPD',
    'Perfil Operacional Estável'
  ];
  private readonly clusterColors = ['#ef4444', '#f59e0b', '#10b981'];

  constructor(
    private analyticsEngine: AnalyticsEngineService,
    private decisionSupport: DecisionSupportService,
    private applicationApi: ApplicationApiService,
    private authService: AuthService
  ) {
    this.authSessionSubscription = this.authService.session$
      .pipe(
        map(session => (session && this.authService.isAuthenticated()
          ? `${session.user.id}:${session.token}`
          : null)),
        distinctUntilChanged(),
        switchMap(sessionKey => {
          this.currentSessionKey = sessionKey;
          this.clearPortfolioState();

          if (!sessionKey) {
            return EMPTY;
          }

          return this.reloadPortfolio().pipe(
            catchError(err => {
              console.error('Falha ao carregar carteira de aplicações', err);
              return EMPTY;
            })
          );
        })
      )
      .subscribe();
  }

  ngOnDestroy(): void {
    this.authSessionSubscription.unsubscribe();
  }

  public initializePortfolio(): void {
    if (!this.authService.isAuthenticated()) {
      this.clearPortfolioState();
      return;
    }

    this.reloadPortfolio().subscribe({
      error: err => console.error('Falha ao carregar carteira de aplicações', err)
    });
  }

  /**
   * Recarrega a carteira ativa do backend, busca a última avaliação de cada aplicação,
   * recalcula clusters K-Means e atualiza os BehaviorSubjects reativos.
   */
  public reloadPortfolio(): Observable<ApplicationRisk[]> {
    const sessionKeyAtStart = this.currentSessionKey;

    return this.applicationApi.listActive().pipe(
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
      }),
      map(({ apps, centroids }) => {
        if (this.currentSessionKey !== sessionKeyAtStart || this.currentSessionKey === null) {
          return [] as ApplicationRisk[];
        }

        // Apps avaliadas ordenadas por RPI desc; não avaliadas no final
        const assessed = apps
          .filter(a => a.rpiScore !== null)
          .sort((a, b) => (b.rpiScore as number) - (a.rpiScore as number));
        const unassessed = apps.filter(a => a.rpiScore === null);
        const sorted = [...assessed, ...unassessed];

        this.centroidsSubject.next(centroids);
        this.applicationsSubject.next(sorted);
        this.updateAggregates(sorted, centroids);
        return sorted;
      })
    );
  }

  private clearPortfolioState(): void {
    this.applicationsSubject.next([]);
    this.centroidsSubject.next([]);
    this.clusterProfilesSubject.next([]);
    this.summarySubject.next(null);
  }

  /**
   * Cadastra uma nova aplicação no backend.
   * Quando reload = true (padrão), recarrega a carteira ao concluir.
   * Quando reload = false (usado em "Salvar e Avaliar"), evita recarregamento duplicado.
   */
  public createApplication(request: ApplicationRequest, reload = true): Observable<ApplicationResponse> {
    return this.applicationApi.create(request).pipe(
      switchMap(created => reload
        ? this.reloadPortfolio().pipe(map(() => created))
        : of(created)
      )
    );
  }

  /**
   * Atualiza os dados cadastrais e indicadores de uma aplicação existente no backend.
   * Quando reload = true (padrão), recarrega a carteira ao concluir.
   */
  public saveApplication(id: string, request: ApplicationRequest, reload = true): Observable<ApplicationResponse> {
    return this.applicationApi.update(id, request).pipe(
      switchMap(updated => reload
        ? this.reloadPortfolio().pipe(map(() => updated))
        : of(updated)
      )
    );
  }

  /**
   * Realiza a inativação lógica de uma aplicação no backend e atualiza a carteira.
   */
  public inactivateApplication(id: string): Observable<void> {
    return this.applicationApi.delete(id).pipe(
      switchMap(() => this.reloadPortfolio()),
      map(() => undefined)
    );
  }

  /**
   * Executa uma avaliação oficial de risco no backend e atualiza a carteira com um único reload.
   */
  public evaluateOfficialApplication(applicationId: string): Observable<RiskAssessmentResponse> {
    return this.applicationApi.evaluateApplication(applicationId).pipe(
      switchMap(assessment => this.reloadPortfolio().pipe(map(() => assessment)))
    );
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
        initialPriority: app.initialPriority,
        priorityLevel: app.priorityLevel,
        priorityLabel: app.priorityLabel,
        technicalDebtAlert: app.technicalDebtAlert,
        triggeredRules: app.triggeredRules,
        criteriaBreakdown: app.criteriaBreakdown,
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
    const initialPriority = (assessment?.initialPriority as PriorityLevel) ?? null;
    const priorityLevel = (assessment?.priority as PriorityLevel) ?? null;
    const rawRules = assessment?.triggeredRules ?? [];
    const r1Triggered = rawRules.some(r => r.ruleCode === 'R1' || r.effect === 'FORCED_P1');
    const r3Triggered = rawRules.some(r => r.ruleCode === 'R3' || r.effect === 'FORCED_P4');

    const triggeredRules: TriggeredRule[] = rawRules.map(r =>
      this.mapOfficialRule(r, initialPriority, priorityLevel, r1Triggered, r3Triggered)
    );

    const criteriaBreakdown: CriterionBreakdown[] = (assessment?.criteriaBreakdown ?? []).map(c => ({
      indicatorCode: c.indicatorCode,
      observedValue: c.observedValue,
      normalizedValue: Number(c.normalizedValue),
      weight: Number(c.weight),
      contributionPoints: Number(c.contributionPoints)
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
      initialPriority,
      priorityLevel,
      priorityLabel: '',  // não presente no DTO do backend
      technicalDebtAlert: assessment?.technicalDebtAlert ?? false,
      // clusterId/clusterName/clusterColor serão sobrescritos pelo K-Means após o mapeamento
      clusterId: 0,
      clusterName: '',
      clusterColor: '',
      triggeredRules,
      criteriaBreakdown,
      keyFactors: [],          // não presente no DTO do backend
      recommendedActions: []   // não presente no DTO do backend
    };
  }

  private mapOfficialRule(
    rule: AssessmentRuleResponse,
    initialPriority: PriorityLevel | null,
    priorityLevel: PriorityLevel | null,
    r1Triggered: boolean,
    r3Triggered: boolean
  ): TriggeredRule {
    const code = rule.ruleCode;
    const effectCode = rule.effect ?? '';
    const priorityChanged = Boolean(initialPriority && priorityLevel && initialPriority !== priorityLevel);

    if (code === 'R1' || effectCode === 'FORCED_P1') {
      const altersPriority = priorityChanged && priorityLevel === 'P1';
      return {
        code,
        title: 'Salvaguarda Perimetral LGPD (Hard Stop)',
        description: rule.description ?? '',
        impact: altersPriority
          ? `Altera a prioridade calculada pelo RPI de ${initialPriority} para P1 (Crítica Imediata).`
          : 'Regra acionada sem alterar a faixa final (a pontuação RPI já classificava a aplicação em P1).',
        severity: 'CRITICAL',
        effectCode,
        altersPriority
      };
    }

    if (code === 'R2' || effectCode === 'ELEVATED_PRIORITY') {
      const altersPriority = !r1Triggered && !r3Triggered && priorityChanged;
      let impact = `Regra acionada sem alteração adicional da prioridade (aplicação já classificada no teto ${priorityLevel ?? 'P1'}).`;
      if (altersPriority) {
        impact = `Eleva a prioridade calculada pelo RPI em um nível: de ${initialPriority} para ${priorityLevel}.`;
      } else if (r1Triggered) {
        impact = 'Regra acionada sem alteração adicional da prioridade (aplicação já enquadrada em P1 pela regra R1).';
      } else if (r3Triggered) {
        impact = 'Regra acionada sem efeito líquido na prioridade final devido à aplicação da regra R3.';
      }
      return {
        code,
        title: 'Auditoria Vencida em Sistema Vital',
        description: rule.description ?? '',
        impact,
        severity: 'WARNING',
        effectCode,
        altersPriority
      };
    }

    if (code === 'R3' || effectCode === 'FORCED_P4') {
      const altersPriority = !r1Triggered && priorityChanged && priorityLevel === 'P4';
      return {
        code,
        title: 'Salvaguarda de Baixo Impacto Operacional',
        description: rule.description ?? '',
        impact: altersPriority
          ? `Reduz e limita a prioridade calculada pelo RPI de ${initialPriority} para o teto P4 (Baixa).`
          : 'Regra acionada sem alterar a faixa final (a pontuação RPI já classificava a aplicação em P4).',
        severity: 'INFO',
        effectCode,
        altersPriority
      };
    }

    if (code === 'R4' || effectCode === 'TECHNICAL_DEBT_ALERT') {
      return {
        code,
        title: 'Alerta de Dívida Técnica Acumulada',
        description: rule.description ?? '',
        impact: 'Gera alerta operacional de superfície de ataque ampla, sem alterar a prioridade calculada pelo RPI.',
        severity: 'WARNING',
        effectCode,
        altersPriority: false
      };
    }

    return {
      code,
      title: code,
      description: rule.description ?? '',
      impact: effectCode,
      severity: 'INFO',
      effectCode,
      altersPriority: false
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
