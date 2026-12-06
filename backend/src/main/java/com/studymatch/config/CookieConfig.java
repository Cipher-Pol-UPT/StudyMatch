package com.studymatch.config;

import org.apache.tomcat.util.http.Rfc6265CookieProcessor;
import org.springframework.boot.tomcat.TomcatContextCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// every cookie tomcat writes is SameSite=Lax unless it sets its own (#622). the session cookie already was, from
// application.properties, but XSRF-TOKEN comes from spring security's csrf.spa(), which doesn't read that property
@Configuration
public class CookieConfig {

  @Bean
  public TomcatContextCustomizer sameSiteCookies() {
    return context -> {
      Rfc6265CookieProcessor cookies = new Rfc6265CookieProcessor();
      cookies.setSameSiteCookies("Lax");
      context.setCookieProcessor(cookies);
    };
  }

}
