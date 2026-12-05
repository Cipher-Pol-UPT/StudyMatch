package com.studymatch.security;

import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.services.UserService;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

  // POST only, everything else needs a session (Swagger reads this too)
  public static final List<String> PUBLIC_ENDPOINTS = List.of(
      "/users/login",
      "/users/forgot-password",
      "/users/reset-password",
      "/support/tickets/",
      "/support/tickets/{token}/replies");

  // GET only, what a certificate's QR code opens, for anyone who scans it, a guest's ticket behind its link,
  // and the calendar feed a calendar app asks for, since it can't log in
  public static final List<String> PUBLIC_GET_ENDPOINTS = List.of(
      "/achievements/certificates/{code}",
      "/support/tickets/{token}",
      "/calendar/feed/{token}.ics");

  // the docs page and its JSON, no data behind them
  private static final String[] API_DOCS = { "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**" };

  @Bean
  public SecurityFilterChain securityFilterChain(HttpSecurity http, SecurityErrorWriter errorWriter,
      UserService userService, SecurityContextRepository securityContextRepository) throws Exception {
    http
        .csrf(csrf -> csrf.spa().csrfTokenRepository(csrfTokenRepository()))
        .cors(Customizer.withDefaults())
        .securityContext(context -> context.securityContextRepository(securityContextRepository))
        .authorizeHttpRequests(auth -> auth
            .requestMatchers(HttpMethod.POST, PUBLIC_ENDPOINTS.toArray(String[]::new)).permitAll()
            .requestMatchers(HttpMethod.GET, API_DOCS).permitAll()
            .requestMatchers(HttpMethod.GET, PUBLIC_GET_ENDPOINTS.toArray(String[]::new)).permitAll()
            .requestMatchers("/ws").hasAnyRole("STUDENT", "TEACHER")
            .anyRequest().authenticated())
        .formLogin(AbstractHttpConfigurer::disable)
        .httpBasic(AbstractHttpConfigurer::disable)
        .logout(logout -> logout
            .logoutUrl("/users/logout")
            .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
        .exceptionHandling(exceptions -> exceptions
            .authenticationEntryPoint((request, response, e) -> errorWriter.write(response, ErrorCode.UNAUTHENTICATED))
            .accessDeniedHandler((request, response, e) -> errorWriter.write(response,
                e instanceof CsrfException ? ErrorCode.CSRF_TOKEN_INVALID : ErrorCode.ACCESS_DENIED)))
        .addFilterAfter(new AccountStateFilter(userService, errorWriter), AuthorizationFilter.class);

    return http.build();
  }

  // the cookie spa() makes, readable by javascript since the frontend sends it back in a header, plus the
  // SameSite the session cookie gets from application.properties, which this one doesn't read
  private static CookieCsrfTokenRepository csrfTokenRepository() {
    CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
    repository.setCookieCustomizer(cookie -> cookie.sameSite("Lax"));
    return repository;
  }

  @Bean
  public CorsConfigurationSource corsConfigurationSource(@Value("${studymatch.frontend-url}") String frontendUrl) {
    CorsConfiguration config = new CorsConfiguration();
    config.setAllowedOrigins(List.of(frontendUrl));
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(List.of("*"));
    config.setAllowCredentials(true);

    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", config);
    return source;
  }

  @Bean
  public PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
    return config.getAuthenticationManager();
  }

  // shared with UserController.login, which saves the login in the session itself since formLogin is off
  @Bean
  public SecurityContextRepository securityContextRepository() {
    return new HttpSessionSecurityContextRepository();
  }

}
