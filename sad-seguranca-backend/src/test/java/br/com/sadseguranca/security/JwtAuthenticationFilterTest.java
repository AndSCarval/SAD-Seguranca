package br.com.sadseguranca.security;

import io.jsonwebtoken.MalformedJwtException;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private CustomUserDetailsService customUserDetailsService;

    @Mock
    private FilterChain filterChain;

    @InjectMocks
    private JwtAuthenticationFilter filter;

    @BeforeEach
    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Deve autenticar usuário no SecurityContext quando Bearer Token for válido e usuário estiver ativo")
    void shouldPopulateSecurityContextForValidToken() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer valid.jwt.token");
        MockHttpServletResponse response = new MockHttpServletResponse();

        UserDetails userDetails = org.springframework.security.core.userdetails.User.builder()
            .username("ciso@organizacao.com.br")
            .password("$2a$10$hash")
            .authorities(new SimpleGrantedAuthority("ROLE_CISO"))
            .build();

        when(jwtService.extractEmail("valid.jwt.token")).thenReturn("ciso@organizacao.com.br");
        when(customUserDetailsService.loadUserByUsername("ciso@organizacao.com.br")).thenReturn(userDetails);
        when(jwtService.isTokenValid("valid.jwt.token", userDetails)).thenReturn(true);

        filter.doFilterInternal(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getName())
            .isEqualTo("ciso@organizacao.com.br");
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Não deve autenticar quando header Authorization estiver ausente")
    void shouldSkipWhenAuthorizationHeaderIsMissing() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verifyNoInteractions(jwtService, customUserDetailsService);
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Não deve autenticar quando token for inválido ou usuário estiver inativo")
    void shouldNotAuthenticateForInvalidTokenOrInactiveUser() throws Exception {
        MockHttpServletRequest malformedReq = new MockHttpServletRequest();
        malformedReq.addHeader(HttpHeaders.AUTHORIZATION, "Bearer malformed");
        when(jwtService.extractEmail("malformed")).thenThrow(new MalformedJwtException("Invalid"));

        filter.doFilterInternal(malformedReq, new MockHttpServletResponse(), filterChain);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();

        MockHttpServletRequest inactiveReq = new MockHttpServletRequest();
        inactiveReq.addHeader(HttpHeaders.AUTHORIZATION, "Bearer inactive.token");
        UserDetails disabledUser = org.springframework.security.core.userdetails.User.builder()
            .username("inativo@organizacao.com.br")
            .password("$2a$10$hash")
            .authorities(new SimpleGrantedAuthority("ROLE_AUDITOR"))
            .disabled(true)
            .build();

        when(jwtService.extractEmail("inactive.token")).thenReturn("inativo@organizacao.com.br");
        when(customUserDetailsService.loadUserByUsername("inativo@organizacao.com.br")).thenReturn(disabledUser);

        filter.doFilterInternal(inactiveReq, new MockHttpServletResponse(), filterChain);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}
