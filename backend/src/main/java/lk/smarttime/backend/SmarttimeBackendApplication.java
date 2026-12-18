package lk.smarttime.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class SmarttimeBackendApplication {
    public static void main(String[] args) {
        SpringApplication.run(SmarttimeBackendApplication.class, args);
    }
}
